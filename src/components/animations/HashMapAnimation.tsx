"use client";

import { useState, useEffect } from "react";
import { Play, Pause, RotateCcw, Hash } from "lucide-react";

interface HashEntry {
  key: string;
  value: number;
  bucketIndex: number;
}

interface Step {
  entries: HashEntry[];
  operation: string;
  description: string;
  highlight?: number;
}

export default function HashMapAnimation() {
  const [steps, setSteps] = useState<Step[]>([]);
  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const BUCKET_COUNT = 5;

  const hashFunction = (key: string): number => {
    let hash = 0;
    for (let i = 0; i < key.length; i++) {
      hash += key.charCodeAt(i);
    }
    return hash % BUCKET_COUNT;
  };

  useEffect(() => {
    const generatedSteps: Step[] = [];
    const entries: HashEntry[] = [];

    generatedSteps.push({
      entries: [],
      operation: "init",
      description: `Initialize HashMap with ${BUCKET_COUNT} buckets`
    });

    // Insert key-value pairs
    const pairs = [
      { key: "apple", value: 5 },
      { key: "banana", value: 7 },
      { key: "cherry", value: 3 },
      { key: "date", value: 9 },
      { key: "elderberry", value: 2 }
    ];

    pairs.forEach(({ key, value }) => {
      const bucketIndex = hashFunction(key);
      entries.push({ key, value, bucketIndex });

      generatedSteps.push({
        entries: [...entries],
        operation: "put",
        description: `Put "${key}": ${value} → hash(${key}) = ${bucketIndex}`,
        highlight: bucketIndex
      });
    });

    // Get operation
    const getKey = "banana";
    const getBucket = hashFunction(getKey);
    generatedSteps.push({
      entries: [...entries],
      operation: "get",
      description: `Get "${getKey}" → hash(${getKey}) = ${getBucket}`,
      highlight: getBucket
    });

    setSteps(generatedSteps);
  }, []);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isPlaying && currentStep < steps.length - 1) {
      interval = setInterval(() => {
        setCurrentStep(prev => prev + 1);
      }, 1500);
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

  // Group entries by bucket
  const buckets: HashEntry[][] = Array.from({ length: BUCKET_COUNT }, () => []);
  current.entries.forEach(entry => {
    buckets[entry.bucketIndex].push(entry);
  });

  return (
    <div className="space-y-8">
      {/* Code Snippet */}
      <div className="bg-slate-900 dark:bg-slate-950 rounded-xl p-6 border border-slate-700">
        <div className="text-xs text-slate-400 mb-2 font-mono">Python</div>
        <pre className="text-sm text-slate-200 font-mono overflow-x-auto">
{`class HashMap:
    def __init__(self, size=5):
        self.size = size
        self.buckets = [[] for _ in range(size)]

    def _hash(self, key):
        return sum(ord(c) for c in key) % self.size

    def put(self, key, value):
        bucket_index = self._hash(key)
        bucket = self.buckets[bucket_index]

        # Update if key exists, else append
        for i, (k, v) in enumerate(bucket):
            if k == key:
                bucket[i] = (key, value)
                return
        bucket.append((key, value))

    def get(self, key):
        bucket_index = self._hash(key)
        bucket = self.buckets[bucket_index]

        for k, v in bucket:
            if k == key:
                return v
        return None`}</pre>
      </div>

      {/* Visualization */}
      <div className="space-y-6">
        <div className="space-y-3">
          {buckets.map((bucket, index) => (
            <div
              key={index}
              className={`
                flex items-center gap-4 p-4 rounded-lg border-2 transition-all duration-300
                ${index === current.highlight
                  ? 'border-pink-500 bg-pink-50 dark:bg-pink-900/20 scale-105 shadow-lg'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/30'
                }
              `}
            >
              {/* Bucket Label */}
              <div className="flex items-center gap-2 min-w-[100px]">
                <Hash className={`w-4 h-4 ${
                  index === current.highlight
                    ? 'text-pink-500'
                    : 'text-slate-400'
                }`} />
                <span className={`font-mono font-bold ${
                  index === current.highlight
                    ? 'text-pink-600 dark:text-pink-400'
                    : 'text-slate-600 dark:text-slate-400'
                }`}>
                  Bucket[{index}]
                </span>
              </div>

              {/* Entries in bucket */}
              <div className="flex flex-wrap gap-2 flex-1">
                {bucket.length === 0 ? (
                  <span className="text-slate-400 dark:text-slate-500 text-sm italic">
                    empty
                  </span>
                ) : (
                  bucket.map((entry, entryIndex) => (
                    <div
                      key={entryIndex}
                      className={`
                        px-3 py-1.5 rounded-md border text-sm font-mono
                        ${index === current.highlight
                          ? 'bg-pink-100 dark:bg-pink-900/40 border-pink-300 dark:border-pink-700 text-pink-700 dark:text-pink-300'
                          : 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }
                      `}
                    >
                      <span className="font-semibold">{entry.key}</span>: {entry.value}
                    </div>
                  ))
                )}
              </div>

              {/* Count badge */}
              {bucket.length > 0 && (
                <div className={`
                  px-2 py-1 rounded-full text-xs font-bold
                  ${index === current.highlight
                    ? 'bg-pink-500 text-white'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                  }
                `}>
                  {bucket.length}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Description */}
        <div className="text-center">
          <p className="text-lg font-semibold text-slate-700 dark:text-slate-300">
            {current.description}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Step {currentStep + 1} of {steps.length} | Total entries: {current.entries.length}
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
            className="px-6 py-2 bg-pink-500 text-white rounded-lg hover:bg-pink-600 transition-colors flex items-center gap-2 font-semibold"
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
            className="bg-pink-500 h-2 rounded-full transition-all duration-300"
            style={{ width: `${((currentStep + 1) / steps.length) * 100}%` }}
          />
        </div>
      </div>
    </div>
  );
}
