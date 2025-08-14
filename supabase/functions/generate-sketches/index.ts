import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import Replicate from "https://esm.sh/replicate@0.25.2"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Max-Age": "86400",
}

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
async function waitForPrediction(predictionId: string, maxWaitTime = 300000): Promise<any> {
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
  
  throw new Error('Prediction timed out')
}

// Function to process a single sketch generation
async function processSketchGeneration(item: any): Promise<any> {
  console.log(`Starting sketch generation for ${item.name}`)
  
  if (!item.swappedImage) {
    console.log(`Skipping ${item.name} - no swapped image available`)
    return {
      ...item,
      sketchImage: null,
      success: false,
      error: 'No swapped image available'
    }
  }

  try {
    const drawingPrompt = `Convert this image into a clean black and white pencil sketch or drawing outline. Preserve the main facial features and clothing details clearly, but remove all colors and shading. Use fine, neat lines for contours and important details, making it look like a hand-drawn outline suitable for coloring or illustration.`

    // Create prediction
    const prediction = await runWithRetry(() =>
      replicate.predictions.create({
        version: "black-forest-labs/flux-kontext-pro",
        input: {
          prompt: drawingPrompt,
          input_image: item.swappedImage,
          output_format: "jpg"
        },
      })
    )
    
    console.log(`Created prediction for ${item.name}: ${prediction.id}`)
    
    // Wait for completion
    const completedPrediction = await waitForPrediction(prediction.id)
    
    console.log(`Sketch generation completed for ${item.name}`)
    
    return {
      ...item,
      sketchImage: completedPrediction.output,
      success: true
    }
  } catch (error: any) {
    console.error(`Error generating sketch for ${item.name}:`, error)
    return {
      ...item,
      sketchImage: null,
      error: error?.message ?? 'Unknown error',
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
    console.log(`🎨 QUEUE SYSTEM: Sketch generation function v2.0 loaded - Sequential processing enabled`)
    console.log(`🎨 QUEUE SYSTEM: Request ID: ${requestId} - Processing started`)
    
    const body = await req.json()
    const { swappedAvatars } = body

    if (!swappedAvatars || !Array.isArray(swappedAvatars)) {
      return new Response(
        JSON.stringify({ error: "swappedAvatars array is required" }), 
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
          status: 400,
        }
      )
    }

    console.log(`🎨 QUEUE SYSTEM [${requestId}]: Starting sketch generation queue for ${swappedAvatars.length} images`)
    console.log(`🎨 QUEUE SYSTEM [${requestId}]: Will process sketches sequentially with 5-second delays`)

    // Add initial delay to ensure we're not hitting rate limits from previous requests
    console.log(`⏳ QUEUE SYSTEM [${requestId}]: Initial 3-second delay before starting...`)
    await sleep(3000)
    console.log(`✅ QUEUE SYSTEM [${requestId}]: Initial delay completed, starting sketch processing`)

    // Process sketches one by one in a queue
    const sketchResults: any[] = []
    
    for (let i = 0; i < swappedAvatars.length; i++) {
      const item = swappedAvatars[i]
      console.log(`🔄 QUEUE SYSTEM [${requestId}]: Processing sketch ${i + 1}/${swappedAvatars.length}: ${item.name}`)
      
      const result = await processSketchGeneration(item)
      sketchResults.push(result)
      
      // Add a longer delay between requests to be more gentle with the API
      if (i < swappedAvatars.length - 1) {
        console.log(`⏳ QUEUE SYSTEM [${requestId}]: Waiting 5 seconds before processing next sketch...`)
        await sleep(5000)
        console.log(`✅ QUEUE SYSTEM [${requestId}]: Delay completed, proceeding to next sketch`)
      }
    }
    
    const successfulSketches = sketchResults.filter(r => r.success)
    console.log(`🎨 QUEUE SYSTEM [${requestId}]: Sketch generation completed: ${successfulSketches.length}/${swappedAvatars.length} successful`)

    return new Response(
      JSON.stringify({ 
        success: true,
        sketches: sketchResults,
        total: sketchResults.length,
        successful: successfulSketches.length,
        message: `Generated ${successfulSketches.length} out of ${swappedAvatars.length} sketches`
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    )

  } catch (error) {
    console.error('Error in generate-sketches function:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    )
  }
})