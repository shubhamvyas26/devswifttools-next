"use client";

import { useState, useEffect } from "react";
import { Play, Pause, RotateCcw } from "lucide-react";

interface Step {
  stack: number[];
  operation: string;
  description: string;
  highlight?: number;
}

export default function StackAnimation() {
  const [steps, setSteps] = useState<Step[]>([]);
  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    const generatedSteps: Step[] = [];
    const stack: number[] = [];

    generatedSteps.push({
      stack: [...stack],
      operation: "init",
      description: "Initialize empty stack"
    });

    // Push operations
    [10, 20, 30, 40].forEach(value => {
      stack.push(value);
      generatedSteps.push({
        stack: [...stack],
        operation: "push",
        description: `Push ${value} onto stack`,
        highlight: stack.length - 1
      });
    });

    // Pop operations
    while (stack.length > 1) {
      const popped = stack.pop()!;
      generatedSteps.push({
        stack: [...stack],
        operation: "pop",
        description: `Pop ${popped} from stack`,
        highlight: stack.length
      });
    }

    // Peek operation
    if (stack.length > 0) {
      generatedSteps.push({
        stack: [...stack],
        operation: "peek",
        description: `Peek: Top element is ${stack[stack.length - 1]}`,
        highlight: stack.length - 1
      });
    }

    setSteps(generatedSteps);
  }, []);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isPlaying && currentStep < steps.length - 1) {
      interval = setInterval(() => {
        setCurrentStep(prev => prev + 1);
      }, 1000);
    } else if (currentStep >= steps.length - 1) {
      setIsPlaying(false);
    }
    return () => clearInterval(interval);
  }, [isPlaying, currentStep, steps.length]);

  const handlePlayPause = () => {
    if (currentStep >= steps.length - 1) {
      setCurrentStep(0);
    }
    setIsPlaying(!isPlaying);
  };

  const handleReset = () => {
    setCurrentStep(0);
    setIsPlaying(false);
  };

  if (steps.length === 0) return <div>Loading...</div>;

  const current = steps[currentStep];

  return (
    <div className="space-y-8">
      {/* Code Snippet */}
      <div className="bg-slate-900 dark:bg-slate-950 rounded-xl p-6 border border-slate-700">
        <div className="text-xs text-slate-400 mb-2 font-mono">JavaScript</div>
        <pre className="text-sm text-slate-200 font-mono overflow-x-auto">
{`class Stack {
  constructor() {
    this.items = [];
  }

  push(element) {
    this.items.push(element);
  }

  pop() {
    return this.items.pop();
  }

  peek() {
    return this.items[this.items.length - 1];
  }
}

const stack = new Stack();
stack.push(10);
stack.push(20);
stack.push(30);
stack.push(40);
stack.pop();  // Returns 40
stack.peek(); // Returns 30`}</pre>
      </div>

      {/* Visualization */}
      <div className="space-y-6">
        <div className="flex flex-col items-center gap-4">
          {/* Stack Container */}
          <div className="relative">
            {/* Top Label */}
            {current.stack.length > 0 && (
              <div className="absolute -top-8 left-1/2 transform -translate-x-1/2">
                <div className="text-xs font-bold text-purple-500 flex items-center gap-2">
                  <span>← TOP</span>
                </div>
              </div>
            )}

            {/* Stack Items */}
            <div className="flex flex-col-reverse gap-0 border-b-4 border-slate-300 dark:border-slate-700 min-h-[300px] justify-end">
              {current.stack.length === 0 ? (
                <div className="text-slate-400 dark:text-slate-500 text-center py-8">
                  Empty Stack
                </div>
              ) : (
                current.stack.map((value, index) => (
                  <div
                    key={index}
                    className={`
                      w-48 h-16 flex items-center justify-center
                      border-2 border-purple-500 rounded-lg
                      font-bold text-xl transition-all duration-300
                      ${index === current.highlight
                        ? 'bg-purple-500 text-white scale-105 shadow-lg'
                        : 'bg-purple-50 dark:bg-purple-900/20 text-purple-700 dark:text-purple-300'
                      }
                    `}
                  >
                    {value}
                  </div>
                ))
              )}
            </div>

            {/* Bottom Label */}
            <div className="text-center mt-2 text-xs font-bold text-slate-500">
              BOTTOM
            </div>
          </div>
        </div>

        {/* Description */}
        <div className="text-center">
          <p className="text-lg font-semibold text-slate-700 dark:text-slate-300">
            {current.description}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Step {currentStep + 1} of {steps.length} | Size: {current.stack.length}
          </p>
        </div>

        {/* Controls */}
        <div className="flex items-center justify-center gap-4">
          <button
            onClick={handleReset}
            className="px-4 py-2 bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors flex items-center gap-2"
          >
            <RotateCcw className="w-4 h-4" />
            Reset
          </button>
          <button
            onClick={handlePlayPause}
            className="px-6 py-2 bg-purple-500 text-white rounded-lg hover:bg-purple-600 transition-colors flex items-center gap-2 font-semibold"
          >
            {isPlaying ? (
              <>
                <Pause className="w-4 h-4" />
                Pause
              </>
            ) : (
              <>
                <Play className="w-4 h-4" />
                Play
              </>
            )}
          </button>
        </div>

        {/* Progress Bar */}
        <div className="w-full bg-slate-200 dark:bg-slate-800 rounded-full h-2">
          <div
            className="bg-purple-500 h-2 rounded-full transition-all duration-300"
            style={{ width: `${((currentStep + 1) / steps.length) * 100}%` }}
          />
        </div>
      </div>
    </div>
  );
}
