import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import Replicate from "https://esm.sh/replicate@0.25.2"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Max-Age': '86400',
}

// Initialize Supabase client
const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const supabase = createClient(supabaseUrl, supabaseServiceKey)

// Initialize Replicate
const replicate = new Replicate({
  auth: Deno.env.get('REPLICATE_API_KEY'),
})

// Utility function for sleeping
const sleep = (ms: number) => new Promise((res) => setTimeout(res, ms));

// Retry function with exponential backoff
async function runWithRetry<T>(fn: () => Promise<T>, maxRetries = 5): Promise<T> {
  let lastError: any
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fn()
    } catch (error) {
      lastError = error
      const msg = String((error as any)?.message ?? '')
      const is429 =
        (error as any)?.response?.status === 429 ||
        (error as any)?.status === 429 ||
        msg.includes('429') ||
        /throttled|rate limit/i.test(msg)

      if (is429) {
        // Extract retry-after from response headers or error message
        const retryAfterMatch = /\"retry_after\":\s*(\d+)/.exec(msg)
        const retryAfterSeconds = retryAfterMatch ? parseInt(retryAfterMatch[1], 10) : 0
        let headerSeconds = 0
        try {
          const h = (error as any)?.response?.headers?.get?.('retry-after')
          headerSeconds = h ? parseInt(h, 10) : 0
        } catch (_) {}

        // Use the retry-after value from API, or exponential backoff with longer delays
        const baseDelay = Math.max(retryAfterSeconds, headerSeconds) * 1000
        const exponentialDelay = 2000 * Math.pow(2, attempt - 1) // Start with 2s, then 4s, 8s, 16s, 32s
        const backoffMs = baseDelay || exponentialDelay
        
        console.warn(`Rate limited (429). Retrying in ${backoffMs}ms (attempt ${attempt}/${maxRetries})`)
        await sleep(backoffMs)
      } else {
        // For non-429 errors, use exponential backoff
        const backoffMs = 1000 * Math.pow(2, attempt - 1) + Math.floor(Math.random() * 1000)
        console.warn(`Request failed. Retrying in ${backoffMs}ms (attempt ${attempt}/${maxRetries})`)
        await sleep(backoffMs)
      }
    }
  }
  throw lastError
}

// Function to wait for prediction completion
async function waitForPrediction(predictionId: string, maxWaitTime = 600000): Promise<any> {
  const startTime = Date.now()
  
  while (Date.now() - startTime < maxWaitTime) {
    try {
      const prediction: any = await replicate.predictions.get(predictionId)
      
      if (prediction.status === 'succeeded') {
        return prediction
      } else if (prediction.status === 'failed') {
        throw new Error(`Prediction failed: ${prediction.error}`)
      } else if (prediction.status === 'canceled') {
        throw new Error('Prediction was canceled')
      }
      
      // Wait 2 seconds before checking again
      await sleep(2000)
    } catch (error) {
      console.error(`Error checking prediction status: ${error}`)
      await sleep(5000) // Wait longer on error
    }
  }
  
  throw new Error('Prediction timed out after 10 minutes')
}

// Function to process a single face swap
async function processFaceSwap(avatar: any, uploadedImageUrl: string): Promise<any> {
  console.log(`Starting face swap for ${avatar.name}`)
  
  try {
    // Validate inputs
    if (!avatar.imageUrl) {
      throw new Error('Avatar image URL is missing')
    }
    if (!uploadedImageUrl) {
      throw new Error('Uploaded image URL is missing')
    }
    
    console.log(`🔄 Creating prediction for ${avatar.name} with image: ${avatar.imageUrl.substring(0, 50)}...`)
    
    // Create prediction
    const prediction = await runWithRetry(() =>
      replicate.predictions.create({
        version: "278a81e7ebb22db98bcba54de985d22cc1abeead2754eb1f2af717247be69b34",
        input: {
          swap_image: uploadedImageUrl,
          input_image: avatar.imageUrl,
        },
      })
    )
    
    console.log(`Created prediction for ${avatar.name}: ${prediction.id}`)
    
    // Wait for completion
    console.log(`⏳ Waiting for prediction completion for ${avatar.name}...`)
    const completedPrediction = await waitForPrediction(prediction.id)
    
    if (!completedPrediction.output) {
      throw new Error('Prediction completed but no output received')
    }
    
    console.log(`Face swap completed for ${avatar.name}`)
    
    return {
      id: avatar.id,
      name: avatar.name,
      category: avatar.category,
      avatarImage: avatar.imageUrl,
      swappedImage: completedPrediction.output,
      success: true
    }
  } catch (error: any) {
    const errorMessage = error?.message || 'Unknown error'
    const errorDetails = error?.response?.status ? `HTTP ${error.response.status}: ${errorMessage}` : errorMessage
    console.error(`Error face swapping ${avatar.name}:`, errorDetails)
    
    return {
      id: avatar.id,
      name: avatar.name,
      category: avatar.category,
      avatarImage: avatar.imageUrl,
      swappedImage: null,
      error: errorDetails,
      success: false
    }
  }
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const requestId = Math.random().toString(36).substring(7);
    console.log(`🚀 QUEUE SYSTEM: Face swap function v2.0 loaded - Sequential processing enabled`)
    console.log(`🚀 QUEUE SYSTEM: Request ID: ${requestId} - Processing started`)
    const { avatars, uploadedImageUrl } = await req.json()

    if (!avatars || !uploadedImageUrl) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields: avatars and uploadedImageUrl' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      )
    }

    console.log(`🚀 QUEUE SYSTEM [${requestId}]: Starting face swap queue for ${avatars.length} avatars`)
    console.log(`🚀 QUEUE SYSTEM [${requestId}]: Will process avatars sequentially with 5-second delays`)

    // Add initial delay to ensure we're not hitting rate limits from previous requests
    console.log(`⏳ QUEUE SYSTEM [${requestId}]: Initial 3-second delay before starting...`)
    await sleep(3000)
    console.log(`✅ QUEUE SYSTEM [${requestId}]: Initial delay completed, starting avatar processing`)

    // Process avatars one by one in a queue
    const swappedResults: any[] = []
    let successfulCount = 0
    let failedCount = 0
    
    for (let i = 0; i < avatars.length; i++) {
      const avatar = avatars[i]
      console.log(`🔄 QUEUE SYSTEM [${requestId}]: Processing avatar ${i + 1}/${avatars.length}: ${avatar.name}`)
      
      const result = await processFaceSwap(avatar, uploadedImageUrl)
      swappedResults.push(result)
      
      // Track success/failure
      if (result.success) {
        successfulCount++
        console.log(`✅ QUEUE SYSTEM [${requestId}]: SUCCESS - ${avatar.name} (${successfulCount}/${i + 1} successful so far)`)
      } else {
        failedCount++
        console.log(`❌ QUEUE SYSTEM [${requestId}]: FAILED - ${avatar.name} - Error: ${result.error}`)
      }
      
      // Add a longer delay between requests to be more gentle with the API
      if (i < avatars.length - 1) {
        console.log(`⏳ QUEUE SYSTEM [${requestId}]: Waiting 5 seconds before processing next avatar...`)
        await sleep(5000)
        console.log(`✅ QUEUE SYSTEM [${requestId}]: Delay completed, proceeding to next avatar`)
      }
    }
    
    const successfulSwaps = swappedResults.filter(r => r.success)
    console.log(`🎯 QUEUE SYSTEM [${requestId}]: FINAL RESULTS - ${successfulSwaps.length}/${avatars.length} successful, ${failedCount} failed`)
    
    // Log details of failed attempts
    const failedSwaps = swappedResults.filter(r => !r.success)
    if (failedSwaps.length > 0) {
      console.log(`❌ QUEUE SYSTEM [${requestId}]: FAILED AVATARS:`)
      failedSwaps.forEach((failed, index) => {
        console.log(`   ${index + 1}. ${failed.name}: ${failed.error}`)
      })
    }

    return new Response(
      JSON.stringify({ 
        success: true,
        swappedAvatars: swappedResults,
        total: swappedResults.length,
        successful: successfulSwaps.length
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    console.error('Error in face-swap function:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }, 
        status: 500 
      }
    )
  }
})