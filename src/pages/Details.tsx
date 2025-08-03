import React, { useState } from "react";
import { StepWizard } from "@/components/StepWizard";
import { MagicButton } from "@/components/ui/magic-button";
import { Card, CardContent } from "@/components/ui/card";
import { Slider } from "@/components/ui/slider";
import { ArrowRight, ArrowLeft, User, Users2, Baby } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";

export const Details: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const bookType = location.state?.bookType || 'children';
  
  const [gender, setGender] = useState<string>('');
  const [age, setAge] = useState<number[]>([6]);

  const handleNext = () => {
    if (!gender) return;
    navigate('/upload', { 
      state: { 
        bookType,
        gender,
        age: age[0]
      }
    });
  };

  const genderOptions = [
    { value: 'boy', label: 'Boy', icon: User, color: 'text-blue-500' },
    { value: 'girl', label: 'Girl', icon: Users2, color: 'text-pink-500' },
    { value: 'other', label: 'Other', icon: Baby, color: 'text-purple-500' },
  ];

  const isChildrensBook = bookType === 'children';

  return (
    <StepWizard currentStep={2} totalSteps={4}>
      <div className="max-w-2xl mx-auto">
        {/* Back Button */}
        <div className="mb-6">
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors font-magic"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </button>
        </div>
        <div className="text-center mb-12">
          <h1 className="font-fairytale text-4xl md:text-5xl font-bold text-foreground mb-4">
            Tell Us About Your Hero
          </h1>
          <p className="font-magic text-lg text-muted-foreground">
            Every great story needs a special character
          </p>
        </div>

        <div className="space-y-8">
          {/* Gender Selection */}
          <Card className="border-2 border-border/50 shadow-magic">
            <CardContent className="p-8">
              <h3 className="font-magic text-xl font-semibold mb-6 text-center">
                Gender
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {genderOptions.map((option) => {
                  const Icon = option.icon;
                  return (
                    <button
                      key={option.value}
                      onClick={() => setGender(option.value)}
                      className={`p-6 rounded-xl border-2 transition-all duration-300 ${
                        gender === option.value
                          ? 'border-primary bg-primary/10 shadow-glow'
                          : 'border-border hover:border-primary/50 hover:shadow-sparkle'
                      }`}
                    >
                      <Icon className={`h-12 w-12 mx-auto mb-3 ${option.color}`} />
                      <span className="font-magic font-medium">{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          {/* Age Selection - Only for children's books */}
          {isChildrensBook && (
            <Card className="border-2 border-border/50 shadow-magic">
              <CardContent className="p-8">
                <h3 className="font-magic text-xl font-semibold mb-6 text-center">
                  Age
                </h3>
                <div className="space-y-6">
                  <div className="text-center">
                    <span className="font-fairytale text-4xl font-bold text-primary">
                      {age[0]}
                    </span>
                    <span className="font-magic text-lg text-muted-foreground ml-2">
                      years old
                    </span>
                  </div>
                  <Slider
                    value={age}
                    onValueChange={setAge}
                    max={12}
                    min={1}
                    step={1}
                    className="w-full"
                  />
                  <div className="flex justify-between text-sm text-muted-foreground font-magic">
                    <span>1 year</span>
                    <span>12 years</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Continue Button */}
          <div className="text-center pt-8">
            <MagicButton
              variant="hero"
              size="hero"
              onClick={handleNext}
              disabled={!gender}
              className="group"
            >
              <span>Continue the Magic</span>
              <ArrowRight className="ml-2 h-5 w-5 group-hover:translate-x-1 transition-transform" />
            </MagicButton>
          </div>
        </div>
      </div>
    </StepWizard>
  );
};