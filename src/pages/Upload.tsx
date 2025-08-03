import React, { useState, useCallback } from "react";
import { StepWizard } from "@/components/StepWizard";
import { MagicButton } from "@/components/ui/magic-button";
import { Card, CardContent } from "@/components/ui/card";
import { Upload as UploadIcon, Check, X, Camera, Sun, Sparkles, ArrowLeft } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";

export const Upload: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const { bookType, gender, age } = location.state || {};
  
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const handleImageUpload = useCallback((file: File) => {
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setUploadedImage(e.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files);
    if (files[0]) {
      handleImageUpload(files[0]);
    }
  }, [handleImageUpload]);

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files[0]) {
      handleImageUpload(files[0]);
    }
  }, [handleImageUpload]);

  const handleCreateBook = () => {
    // Here you would typically send the data to your backend
    console.log('Creating book with:', { bookType, gender, age, image: uploadedImage });
    alert('🎉 Magic is happening! Your storybook is being created!');
  };

  const uploadTips = [
    { icon: Camera, text: "Clear Face", valid: true, description: "Face should be clearly visible" },
    { icon: Sun, text: "Bright Lighting", valid: true, description: "Good lighting helps our AI work better" },
    { icon: X, text: "No Sunglasses", valid: false, description: "Eyes should be visible" },
    { icon: X, text: "No Filters", valid: false, description: "Natural photos work best" },
  ];

  return (
    <StepWizard currentStep={3} totalSteps={4}>
      <div className="max-w-2xl mx-auto">
        {/* Back Button */}
        <div className="mb-6">
          <button
            onClick={() => navigate('/details', { state: { bookType } })}
            className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors font-magic"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Details
          </button>
        </div>
        <div className="text-center mb-12">
          <h1 className="font-fairytale text-4xl md:text-5xl font-bold text-foreground mb-4">
            Upload Your Hero's Photo
          </h1>
          <p className="font-magic text-lg text-muted-foreground">
            Let's bring your character to life!
          </p>
        </div>

        <div className="space-y-8">
          {/* Upload Area */}
          <Card className="border-2 border-dashed border-primary/50 shadow-magic overflow-hidden">
            <CardContent className="p-0">
              <div
                className={`relative min-h-[300px] flex flex-col items-center justify-center transition-all duration-300 ${
                  isDragging 
                    ? 'bg-primary/10 border-primary' 
                    : uploadedImage 
                      ? 'bg-background' 
                      : 'bg-gradient-fairy hover:bg-primary/5'
                }`}
                onDrop={handleDrop}
                onDragOver={(e) => e.preventDefault()}
                onDragEnter={() => setIsDragging(true)}
                onDragLeave={() => setIsDragging(false)}
              >
                {uploadedImage ? (
                  <div className="relative w-full">
                    <img 
                      src={uploadedImage} 
                      alt="Uploaded hero" 
                      className="w-full h-64 object-cover rounded-lg shadow-glow"
                    />
                    <div className="absolute top-4 right-4">
                      <div className="bg-primary text-white rounded-full p-2 shadow-sparkle">
                        <Sparkles className="h-5 w-5" />
                      </div>
                    </div>
                    <button
                      onClick={() => setUploadedImage(null)}
                      className="absolute top-4 left-4 bg-background/80 hover:bg-background rounded-full p-2 transition-colors"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                ) : (
                  <>
                    <UploadIcon className="h-16 w-16 text-primary/60 mb-4" />
                    <h3 className="font-magic text-xl font-semibold mb-2">
                      {isDragging ? 'Drop your photo here!' : 'Upload Photo'}
                    </h3>
                    <p className="text-muted-foreground font-magic mb-6 text-center">
                      Drag and drop your image or click to browse
                    </p>
                    <MagicButton variant="magic" size="lg">
                      <label htmlFor="photo-upload" className="cursor-pointer">
                        Choose Photo
                      </label>
                    </MagicButton>
                    <input
                      id="photo-upload"
                      type="file"
                      accept="image/*"
                      onChange={handleFileInput}
                      className="hidden"
                    />
                  </>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Upload Tips */}
          <Card className="border border-border/50 shadow-sparkle">
            <CardContent className="p-6">
              <h3 className="font-magic text-lg font-semibold mb-4 text-center">
                📸 Photo Tips for Best Results
              </h3>
              <div className="grid grid-cols-2 gap-4">
                {uploadTips.map((tip, index) => {
                  const Icon = tip.icon;
                  return (
                    <div key={index} className="flex items-start gap-3">
                      <div className={`p-2 rounded-full ${tip.valid ? 'bg-green-100' : 'bg-red-100'}`}>
                        {tip.valid ? (
                          <Check className="h-4 w-4 text-green-600" />
                        ) : (
                          <Icon className="h-4 w-4 text-red-600" />
                        )}
                      </div>
                      <div>
                        <span className="font-magic font-medium text-sm">{tip.text}</span>
                        <p className="text-xs text-muted-foreground">{tip.description}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Create Book Button */}
          {uploadedImage && (
            <div className="text-center pt-8">
              <MagicButton
                variant="hero"
                size="hero"
                onClick={handleCreateBook}
                className="group animate-pulse"
              >
                <Sparkles className="mr-2 h-6 w-6 group-hover:animate-spin" />
                <span>Create My Magical Book!</span>
                <Sparkles className="ml-2 h-6 w-6 group-hover:animate-spin" />
              </MagicButton>
            </div>
          )}
        </div>
      </div>
    </StepWizard>
  );
};