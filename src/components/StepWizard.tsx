import React from "react";
import { ProgressMagic } from "@/components/ui/progress-magic";
import { Sparkles } from "lucide-react";

interface StepWizardProps {
  currentStep: number;
  totalSteps: number;
  children: React.ReactNode;
}

const stepLabels = [
  "Book Type",
  "Details",
  "Upload Photo", 
  "Magic Begins..."
];

export const StepWizard: React.FC<StepWizardProps> = ({ 
  currentStep, 
  totalSteps, 
  children 
}) => {
  const progress = (currentStep / totalSteps) * 100;

  return (
    <div className="min-h-screen bg-gradient-fairy">
      {/* Magic Progress Bar */}
      <div className="sticky top-0 z-50 bg-background/95 backdrop-blur-sm border-b border-border">
        <div className="container max-w-4xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary sparkle" />
              <span className="font-magic font-semibold text-foreground">
                Step {currentStep} of {totalSteps}
              </span>
            </div>
            <span className="text-sm text-muted-foreground font-magic">
              {stepLabels[currentStep - 1]}
            </span>
          </div>
          <ProgressMagic value={progress} className="h-2" />
        </div>
      </div>

      {/* Content */}
      <div className="container max-w-4xl mx-auto px-4 py-8">
        {children}
      </div>
    </div>
  );
};