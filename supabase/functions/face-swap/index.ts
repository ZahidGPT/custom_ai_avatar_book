import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import Replicate from "https://esm.sh/replicate@0.25.2"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const { avatars, uploadedImageUrl } = await req.json()

    if (!avatars || !uploadedImageUrl) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields: avatars and uploadedImageUrl' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
      )
    }

    console.log(`Face swapping ${avatars.length} avatars`)

    // Initialize Replicate
    const replicate = new Replicate({
      auth: Deno.env.get('REPLICATE_API_TOKEN'),
    })

    // Filter out avatars without images to avoid unnecessary API calls
    const validAvatars = avatars.filter(avatar => avatar.imageUrl)
    console.log(`Processing ${validAvatars.length} valid avatars out of ${avatars.length} total`)

    // Face swap with rate limiting - process in smaller batches
    const BATCH_SIZE = 3 // Process 3 at a time to avoid rate limits
    const swappedResults = []

    for (let i = 0; i < validAvatars.length; i += BATCH_SIZE) {
      const batch = validAvatars.slice(i, i + BATCH_SIZE)
      console.log(`Processing batch ${Math.floor(i/BATCH_SIZE) + 1} with ${batch.length} avatars`)

      const batchPromises = batch.map(async (avatar) => {
        try {
          console.log(`Face swapping ${avatar.name} with original photo`)

          // Call Replicate face swap API
          const output = await replicate.run(
            "codeplugtech/face-swap:278a81e7ebb22db98bcba54de985d22cc1abeead2754eb1f2af717247be69b34",
            {
              input: {
                swap_image: uploadedImageUrl,    // original child photo (face to swap in)
                input_image: avatar.imageUrl     // avatar AI image (base)
              }
            }
          )

          return {
            id: avatar.id,
            name: avatar.name,
            category: avatar.category,
            avatarImage: avatar.imageUrl,
            swappedImage: Array.isArray(output) ? output[0] : output
          }
        } catch (error) {
          console.error(`Error face swapping ${avatar.name}:`, error)
          return {
            id: avatar.id,
            name: avatar.name,
            category: avatar.category,
            avatarImage: avatar.imageUrl,
            swappedImage: null,
            error: error.message
          }
        }
      })

      const batchResults = await Promise.all(batchPromises)
      swappedResults.push(...batchResults)

      // Add delay between batches to respect rate limits
      if (i + BATCH_SIZE < validAvatars.length) {
        console.log('Waiting 3 seconds before next batch to respect rate limits...')
        await new Promise(resolve => setTimeout(resolve, 3000))
      }
    }

    // Add any avatars that didn't have images
    const invalidAvatars = avatars.filter(avatar => !avatar.imageUrl).map(avatar => ({
      id: avatar.id,
      name: avatar.name,
      category: avatar.category,
      avatarImage: null,
      swappedImage: null,
      error: "No avatar image available"
    }))

    const allResults = [...swappedResults, ...invalidAvatars]

    console.log(`Face swapped ${allResults.length} avatars`)

    return new Response(
      JSON.stringify({ 
        success: true,
        swappedAvatars: allResults,
        total: allResults.length
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    )

  } catch (error) {
    console.error('Error in face-swap function:', error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 500 }
    )
  }
})