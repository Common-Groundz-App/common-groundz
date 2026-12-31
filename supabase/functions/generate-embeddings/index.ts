import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';
import { isServiceCaller } from '../_shared/callerAuth.ts';
import { isUuid, reviewEmbeddingText, sha256Hex } from '../_shared/embeddingRequest.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function getTableName(type: string): string | null {
  switch(type) {
    case 'review': return 'reviews';
    case 'profile': return 'profiles';
    case 'memory': return 'user_conversation_memory';
    case 'relationship': return 'product_relationships';
    default: return null;
  }
}

interface TextInput {
  id: string;
  content: string;
  type: 'review' | 'profile' | 'memory' | 'relationship';
  // Reviews only: the title and description the content was built from. The
  // embedding is stored only if the review still has exactly this text.
  source?: { title?: string | null; description?: string | null };
}

interface EmbeddingResult {
  id: string;
  embedding: number[];
  type: string;
}

interface ErrorResult {
  id: string;
  error: string;
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const startTime = Date.now();
  console.log('generate-embeddings: Request started');

  try {
    const { texts } = await req.json() as { texts: TextInput[] };

    // Validate input
    if (!texts || !Array.isArray(texts) || texts.length === 0) {
      return new Response(
        JSON.stringify({ error: 'texts array is required and must not be empty' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (texts.length > 100) {
      return new Response(
        JSON.stringify({ error: 'Maximum 100 texts per request' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabaseClient = createClient(supabaseUrl, supabaseServiceKey);

    // Backend only. Accepted callers: another backend function presenting the
    // service role key, or a database trigger whose request carries a
    // short-lived signature over this exact record and text. The signing key
    // stays inside the database, which also verifies the signature. Everyone
    // else is refused before any text is sent out or anything is stored.
    let callerKind: 'service' | 'signed' | null = isServiceCaller(req) ? 'service' : null;
    if (!callerKind) {
      const timestamp = req.headers.get('x-embedding-timestamp');
      const signature = req.headers.get('x-embedding-signature');
      const only = texts.length === 1 ? texts[0] : null;
      if (timestamp && signature && only && isUuid(only.id)
          && typeof only.content === 'string' && typeof only.type === 'string') {
        const { data: valid, error: validError } = await supabaseClient.rpc(
          'is_valid_embedding_request',
          {
            p_record_id: only.id,
            p_content_type: only.type,
            p_content_sha256: await sha256Hex(only.content),
            p_timestamp: timestamp,
            p_signature: signature,
          },
        );
        if (!validError && valid === true) callerKind = 'signed';
      }
    }
    if (!callerKind) {
      return new Response(
        JSON.stringify({ error: 'Not authorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const openAIApiKey = Deno.env.get('OPENAI_API_KEY');
    if (!openAIApiKey) {
      console.error('OPENAI_API_KEY is not configured');
      return new Response(
        JSON.stringify({ error: 'OpenAI API key is not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Processing ${texts.length} texts with types:`, texts.map(t => t.type));

    // Reviews: only published, Public reviews are embedded. The check runs
    // before the text leaves for the embedding provider, so a Private review is
    // neither sent out nor stored. (A database trigger enforces the same rule on
    // the stored column.) Non-UUID ids are search queries, not saved reviews.
    const isSavedReview = (item: TextInput) => item.type === 'review' && isUuid(item.id);
    const savedReviewIds = [...new Set(texts.filter(isSavedReview).map(t => t.id))];
    const eligibleReviewIds = new Set<string>();
    if (savedReviewIds.length > 0) {
      const { data: eligible, error: eligibleError } = await supabaseClient
        .from('reviews')
        .select('id')
        .in('id', savedReviewIds)
        .eq('status', 'published')
        .eq('visibility', 'public');
      if (eligibleError) {
        console.error('Failed to check review eligibility:', eligibleError);
        return new Response(
          JSON.stringify({ error: 'Failed to check review eligibility' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      for (const row of eligible ?? []) eligibleReviewIds.add(String(row.id).toLowerCase());
    }
    const isIneligibleReview = (item: TextInput) =>
      isSavedReview(item) && !eligibleReviewIds.has(String(item.id).toLowerCase());

    // The source fields are not part of the signature, so for a signed request
    // they must reproduce the signed text exactly. (The save routine then also
    // compares them with the review as it is at that moment.)
    const hasMismatchedSource = (item: TextInput) =>
      callerKind === 'signed' && isSavedReview(item) &&
      (!item.source || reviewEmbeddingText(item.source.title, item.source.description) !== item.content);
    const sourceById = new Map<string, { title: string | null; description: string | null }>();
    for (const item of texts) {
      if (isSavedReview(item) && item.source && typeof item.source === 'object') {
        sourceById.set(item.id, {
          title: item.source.title ?? null,
          description: item.source.description ?? null,
        });
      }
    }

    // Preprocess texts based on content type
    const preprocessedTexts = texts.map(item => {
      if (isIneligibleReview(item)) {
        return { id: item.id, text: null, type: item.type, reason: 'Review is not eligible for embedding' };
      }
      if (hasMismatchedSource(item)) {
        return { id: item.id, text: null, type: item.type, reason: 'Source text does not match the signed content' };
      }
      if (!item.content || item.content.trim().length === 0) {
        return { id: item.id, text: null, type: item.type, reason: 'Empty content provided' };
      }

      let processedText = item.content;

      // Add context based on content type
      switch (item.type) {
        case 'review':
          processedText = `Product Review: ${item.content}`;
          break;
        case 'profile':
          processedText = `User Profile: ${item.content}`;
          break;
        case 'memory':
          processedText = `Conversation Memory: ${item.content}`;
          break;
        case 'relationship':
          processedText = `Product Relationship: ${item.content}`;
          break;
      }

      return { id: item.id, text: processedText, type: item.type, reason: null };
    });

    // Filter out empty texts and track errors
    const validTexts = preprocessedTexts.filter(item => item.text !== null);
    const errors: ErrorResult[] = preprocessedTexts
      .filter(item => item.text === null)
      .map(item => ({ id: item.id, error: item.reason ?? 'Empty content provided' }));

    if (validTexts.length === 0) {
      return new Response(
        JSON.stringify({ 
          embeddings: [], 
          errors: errors.length > 0 ? errors : [{ id: 'all', error: 'No valid texts to process' }] 
        }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Calling OpenAI API with ${validTexts.length} valid texts`);

    // Call OpenAI Embeddings API
    const response = await fetch('https://api.openai.com/v1/embeddings', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${openAIApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'text-embedding-3-small',
        input: validTexts.map(item => item.text),
        encoding_format: 'float',
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('OpenAI API error:', response.status, errorText);

      // Handle rate limit errors
      if (response.status === 429) {
        return new Response(
          JSON.stringify({ error: 'Rate limit exceeded. Please try again later.' }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      // Handle authentication errors
      if (response.status === 401) {
        return new Response(
          JSON.stringify({ error: 'Invalid OpenAI API key' }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      return new Response(
        JSON.stringify({ error: `OpenAI API error: ${response.status}` }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const data = await response.json();

    // Extract embeddings and match them back to original IDs
    const embeddings: EmbeddingResult[] = data.data.map((item: any, index: number) => ({
      id: validTexts[index].id,
      embedding: item.embedding,
      type: validTexts[index].type,
    }));

    const duration = Date.now() - startTime;
    console.log(`Successfully generated ${embeddings.length} embeddings in ${duration}ms`);

    // Save embeddings back to the database
    const saveResults = [];
    for (const embedding of embeddings) {
      try {
        const tableName = getTableName(embedding.type);
        if (!isUuid(embedding.id)) {
          // A search query, not a saved record: nothing to store.
          saveResults.push({ id: embedding.id, saved: false, error: 'Not a saved record' });
        } else if (embedding.type === 'review') {
          // Reviews are stored only through the version-checked routine: the
          // review must still be published, Public and have the embedded text.
          const source = sourceById.get(embedding.id);
          if (!source) {
            saveResults.push({ id: embedding.id, saved: false, error: 'Missing source text version' });
          } else {
            const { data: stored, error: storeError } = await supabaseClient.rpc('store_review_embedding', {
              p_review_id: embedding.id,
              p_embedding: JSON.stringify(embedding.embedding),
              p_title: source.title,
              p_description: source.description,
            });
            if (storeError) {
              console.error(`Failed to save embedding for ${embedding.id}:`, storeError);
              saveResults.push({ id: embedding.id, saved: false, error: storeError.message });
            } else if (stored !== true) {
              saveResults.push({ id: embedding.id, saved: false, error: 'Review changed or is no longer eligible' });
            } else {
              saveResults.push({ id: embedding.id, saved: true });
            }
          }
        } else if (tableName) {
          console.log(`Saving embedding to ${tableName} for ID: ${embedding.id}`);
          const { error: updateError } = await supabaseClient
            .from(tableName)
            .update({
              embedding: JSON.stringify(embedding.embedding),
              embedding_updated_at: new Date().toISOString()
            })
            .eq('id', embedding.id);

          if (updateError) {
            console.error(`Failed to save embedding for ${embedding.id}:`, updateError);
            saveResults.push({ id: embedding.id, saved: false, error: updateError.message });
          } else {
            console.log(`Successfully saved embedding for ${embedding.id}`);
            saveResults.push({ id: embedding.id, saved: true });
          }
        } else {
          console.error(`Unknown table type: ${embedding.type}`);
          saveResults.push({ id: embedding.id, saved: false, error: 'Unknown table type' });
        }
      } catch (err) {
        console.error(`Exception saving embedding for ${embedding.id}:`, err);
        saveResults.push({ id: embedding.id, saved: false, error: err instanceof Error ? err.message : 'Unknown error' });
      }
    }

    const responseData: any = { 
      embeddings,
      saveResults,
      savedCount: saveResults.filter(r => r.saved).length,
      totalCount: embeddings.length
    };
    if (errors.length > 0) {
      responseData.errors = errors;
    }

    console.log(`Saved ${responseData.savedCount}/${responseData.totalCount} embeddings to database`);

    return new Response(
      JSON.stringify(responseData),
      { 
        status: 200, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );

  } catch (error) {
    console.error('Error in generate-embeddings function:', error);
    return new Response(
      JSON.stringify({ 
        error: error instanceof Error ? error.message : 'Unknown error occurred' 
      }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});
