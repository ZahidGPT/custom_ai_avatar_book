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
      auth: Deno.env.get('REPLICATE_API_KEY'),
    })

    // Face swap each avatar
    const swapPromises = avatars.map(async (avatar) => {
      try {
        console.log(`Face swapping ${avatar.name} with original photo`)

        // Call Replicate face swap API
        const output = await replicate.run(
          "cdingram/face-swap:d1d6ea8c8be89d664a07a457526f7128109dee7030fdac424788d762c71ed111",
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
          swappedImage: Array.isArray(output) ? output[0] : (typeof output === 'object' && output !== null && 'url' in output && typeof (output as any).url === 'function' ? (output as any).url() : output)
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

    // Wait for all face swaps to complete
    const swappedResults = await Promise.all(swapPromises)
    
    console.log(`Face swapped ${swappedResults.length} avatars`)

    return new Response(
      JSON.stringify({ 
        success: true,
        swappedAvatars: swappedResults,
        total: swappedResults.length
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