"use client";

import { useState, useEffect } from "react";
import { Play, Pause, RotateCcw } from "lucide-react";

interface Step {
  array: number[];
  comparing?: [number, number];
  swapping?: [number, number];
  sorted?: number[];
  description: string;
}

export default function ArrayAnimation() {
  const [steps, setSteps] = useState<Step[]>([]);
  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  // Bubble Sort Algorithm
  useEffect(() => {
    const arr = [64, 34, 25, 12, 22, 11, 90];
    const generatedSteps: Step[] = [];

    generatedSteps.push({
      array: [...arr],
      description: "Initial unsorted array"
    });

    const n = arr.length;
    for (let i = 0; i < n - 1; i++) {
      for (let j = 0; j < n - i - 1; j++) {
        // Comparing
        generatedSteps.push({
          array: [...arr],
          comparing: [j, j + 1],
          description: `Comparing ${arr[j]} and ${arr[j + 1]}`
        });

        if (arr[j] > arr[j + 1]) {
          // Swapping
          generatedSteps.push({
            array: [...arr],
            swapping: [j, j + 1],
            description: `Swapping ${arr[j]} and ${arr[j + 1]}`
          });

          [arr[j], arr[j + 1]] = [arr[j + 1], arr[j]];

          generatedSteps.push({
            array: [...arr],
            description: `After swap: ${arr[j + 1]} > ${arr[j]}`
          });
        }
      }
    }

    generatedSteps.push({
      array: [...arr],
      sorted: arr.map((_, i) => i),
      description: "Array is now sorted!"
    });

    setSteps(generatedSteps);
  }, []);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isPlaying && currentStep < steps.length - 1) {
      interval = setInterval(() => {
        setCurrentStep(prev => prev + 1);
      }, 800);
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
        <div className="text-xs text-slate-400 mb-2 font-mono">Python</div>
        <pre className="text-sm text-slate-200 font-mono overflow-x-auto">
{`def bubble_sort(arr):
    n = len(arr)
    for i in range(n - 1):
        for j in range(n - i - 1):
            if arr[j] > arr[j + 1]:
                arr[j], arr[j + 1] = arr[j + 1], arr[j]
    return arr

# Example
arr = [64, 34, 25, 12, 22, 11, 90]
sorted_arr = bubble_sort(arr)`}</pre>
      </div>

      {/* Visualization */}
      <div className="space-y-6">
        <div className="flex justify-center items-end gap-3 min-h-[300px]">
          {current.array.map((value, index) => {
            const isComparing = current.comparing?.includes(index);
            const isSwapping = current.swapping?.includes(index);
            const isSorted = current.sorted?.includes(index);

            return (
              <div key={index} className="flex flex-col items-center gap-2">
                <div
                  className={`
                    w-16 flex items-end justify-center rounded-lg transition-all duration-300
                    ${isSwapping ? 'bg-red-500 scale-110 shadow-lg' :
                      isComparing ? 'bg-yellow-500 scale-105' :
                      isSorted ? 'bg-green-500' :
                      'bg-indigo-500'}
                  `}
                  style={{ height: `${value * 3}px` }}
                >
                  <span className="text-white font-bold text-sm pb-2">{value}</span>
                </div>
                <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                  [{index}]
                </span>
              </div>
            );
          })}
        </div>

        {/* Description */}
        <div className="text-center">
          <p className="text-lg font-semibold text-slate-700 dark:text-slate-300">
            {current.description}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Step {currentStep + 1} of {steps.length}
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
            className="px-6 py-2 bg-indigo-500 text-white rounded-lg hover:bg-indigo-600 transition-colors flex items-center gap-2 font-semibold"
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
            className="bg-indigo-500 h-2 rounded-full transition-all duration-300"
            style={{ width: `${((currentStep + 1) / steps.length) * 100}%` }}
          />
        </div>
      </div>
    </div>
  );
}
