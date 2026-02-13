"use client";

import { useState, useEffect } from "react";
import { Play, Pause, RotateCcw, ArrowRight } from "lucide-react";

interface Step {
  queue: number[];
  operation: string;
  description: string;
  highlight?: "front" | "rear";
}

export default function QueueAnimation() {
  const [steps, setSteps] = useState<Step[]>([]);
  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    const generatedSteps: Step[] = [];
    const queue: number[] = [];

    generatedSteps.push({
      queue: [...queue],
      operation: "init",
      description: "Initialize empty queue"
    });

    // Enqueue operations
    [5, 10, 15, 20, 25].forEach(value => {
      queue.push(value);
      generatedSteps.push({
        queue: [...queue],
        operation: "enqueue",
        description: `Enqueue ${value} at rear`,
        highlight: "rear"
      });
    });

    // Dequeue operations
    while (queue.length > 2) {
      const dequeued = queue.shift()!;
      generatedSteps.push({
        queue: [...queue],
        operation: "dequeue",
        description: `Dequeue ${dequeued} from front`,
        highlight: "front"
      });
    }

    // Peek operation
    if (queue.length > 0) {
      generatedSteps.push({
        queue: [...queue],
        operation: "peek",
        description: `Peek: Front element is ${queue[0]}`,
        highlight: "front"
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
        <div className="text-xs text-slate-400 mb-2 font-mono">Go</div>
        <pre className="text-sm text-slate-200 font-mono overflow-x-auto">
{`type Queue struct {
    items []int
}

func (q *Queue) Enqueue(element int) {
    q.items = append(q.items, element)
}

func (q *Queue) Dequeue() int {
    if len(q.items) == 0 {
        return -1
    }
    element := q.items[0]
    q.items = q.items[1:]
    return element
}

func (q *Queue) Peek() int {
    return q.items[0]
}

// Usage
q := &Queue{}
q.Enqueue(5)
q.Enqueue(10)
q.Dequeue()  // Returns 5`}</pre>
      </div>

      {/* Visualization */}
      <div className="space-y-6">
        <div className="flex flex-col items-center gap-6">
          {/* Labels */}
          <div className="flex items-center justify-between w-full max-w-3xl px-4">
            <div className="text-sm font-bold text-blue-500 flex items-center gap-2">
              FRONT →
            </div>
            <div className="text-sm font-bold text-blue-500 flex items-center gap-2">
              ← REAR
            </div>
          </div>

          {/* Queue Container */}
          <div className="flex items-center gap-3">
            {current.queue.length === 0 ? (
              <div className="w-96 h-20 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-lg flex items-center justify-center text-slate-400 dark:text-slate-500">
                Empty Queue
              </div>
            ) : (
              current.queue.map((value, index) => (
                <div key={index} className="flex items-center gap-2">
                  <div
                    className={`
                      w-20 h-20 flex items-center justify-center
                      border-2 border-blue-500 rounded-lg
                      font-bold text-xl transition-all duration-300
                      ${(index === 0 && current.highlight === "front") ||
                        (index === current.queue.length - 1 && current.highlight === "rear")
                        ? 'bg-blue-500 text-white scale-110 shadow-lg'
                        : 'bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300'
                      }
                    `}
                  >
                    {value}
                  </div>
                  {index < current.queue.length - 1 && (
                    <ArrowRight className="w-5 h-5 text-slate-400" />
                  )}
                </div>
              ))
            )}
          </div>

          {/* Index Labels */}
          {current.queue.length > 0 && (
            <div className="flex items-center gap-3">
              {current.queue.map((_, index) => (
                <div key={index} className="flex items-center gap-2">
                  <div className="w-20 text-center">
                    <span className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                      [{index}]
                    </span>
                  </div>
                  {index < current.queue.length - 1 && (
                    <div className="w-5" />
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Description */}
        <div className="text-center">
          <p className="text-lg font-semibold text-slate-700 dark:text-slate-300">
            {current.description}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Step {currentStep + 1} of {steps.length} | Size: {current.queue.length}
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
            className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors flex items-center gap-2 font-semibold"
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
            className="bg-blue-500 h-2 rounded-full transition-all duration-300"
            style={{ width: `${((currentStep + 1) / steps.length) * 100}%` }}
          />
        </div>
      </div>
    </div>
  );
}
