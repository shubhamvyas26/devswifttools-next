"use client";

import { useState, useEffect } from "react";
import { Play, Pause, RotateCcw, HardDrive } from "lucide-react";

interface CacheEntry {
  key: string;
  value: number;
  accessTime: number;
}

interface Step {
  cache: CacheEntry[];
  capacity: number;
  operation: string;
  key?: string;
  hit?: boolean;
  evicted?: string;
  description: string;
}

export default function CacheAnimation() {
  const [steps, setSteps] = useState<Step[]>([]);
  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const CAPACITY = 3;

  useEffect(() => {
    const generatedSteps: Step[] = [];
    const cache: CacheEntry[] = [];
    let time = 0;

    generatedSteps.push({
      cache: [],
      capacity: CAPACITY,
      operation: "init",
      description: `Initialize LRU Cache with capacity ${CAPACITY}`
    });

    const operations = [
      { op: "put", key: "A", value: 1 },
      { op: "put", key: "B", value: 2 },
      { op: "put", key: "C", value: 3 },
      { op: "get", key: "A" },
      { op: "put", key: "D", value: 4 },
      { op: "get", key: "B" },
      { op: "put", key: "E", value: 5 }
    ];

    operations.forEach(({ op, key, value }) => {
      time++;

      if (op === "get") {
        const index = cache.findIndex(e => e.key === key);
        if (index !== -1) {
          cache[index].accessTime = time;
          generatedSteps.push({
            cache: JSON.parse(JSON.stringify(cache)),
            capacity: CAPACITY,
            operation: "get",
            key,
            hit: true,
            description: `GET "${key}" - CACHE HIT! Update access time`
          });
        } else {
          generatedSteps.push({
            cache: JSON.parse(JSON.stringify(cache)),
            capacity: CAPACITY,
            operation: "get",
            key,
            hit: false,
            description: `GET "${key}" - CACHE MISS`
          });
        }
      } else if (op === "put") {
        const existing = cache.findIndex(e => e.key === key);

        if (existing !== -1) {
          cache[existing].value = value!;
          cache[existing].accessTime = time;
          generatedSteps.push({
            cache: JSON.parse(JSON.stringify(cache)),
            capacity: CAPACITY,
            operation: "put",
            key,
            description: `PUT "${key}": ${value} - Update existing entry`
          });
        } else {
          let evicted;
          if (cache.length >= CAPACITY) {
            cache.sort((a, b) => a.accessTime - b.accessTime);
            evicted = cache.shift()!.key;
          }

          cache.push({ key, value: value!, accessTime: time });

          generatedSteps.push({
            cache: JSON.parse(JSON.stringify(cache)),
            capacity: CAPACITY,
            operation: "put",
            key,
            evicted,
            description: evicted
              ? `PUT "${key}": ${value} - Evict LRU "${evicted}"`
              : `PUT "${key}": ${value} - Add to cache`
          });
        }
      }
    });

    setSteps(generatedSteps);
  }, []);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isPlaying && currentStep < steps.length - 1) {
      interval = setInterval(() => {
        setCurrentStep(prev => prev + 1);
      }, 1200);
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
  const sorted = [...current.cache].sort((a, b) => b.accessTime - a.accessTime);

  return (
    <div className="space-y-8">
      {/* Code Snippet */}
      <div className="bg-slate-900 dark:bg-slate-950 rounded-xl p-6 border border-slate-700">
        <div className="text-xs text-slate-400 mb-2 font-mono">Python</div>
        <pre className="text-sm text-slate-200 font-mono overflow-x-auto">
{`class LRUCache:
    def __init__(self, capacity):
        self.capacity = capacity
        self.cache = {}
        self.access_order = []

    def get(self, key):
        if key in self.cache:
            # Move to end (most recently used)
            self.access_order.remove(key)
            self.access_order.append(key)
            return self.cache[key]
        return -1

    def put(self, key, value):
        if key in self.cache:
            self.access_order.remove(key)
        elif len(self.cache) >= self.capacity:
            # Evict least recently used
            lru = self.access_order.pop(0)
            del self.cache[lru]

        self.cache[key] = value
        self.access_order.append(key)`}</pre>
      </div>

      {/* Visualization */}
      <div className="space-y-6">
        <div className="space-y-3">
          {sorted.length === 0 ? (
            <div className="p-8 border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-lg text-center text-slate-400 dark:text-slate-500">
              Empty Cache
            </div>
          ) : (
            sorted.map((entry, index) => (
              <div
                key={entry.key}
                className={`
                  p-4 rounded-lg border-2 transition-all duration-300
                  ${entry.key === current.key
                    ? 'border-violet-500 bg-violet-50 dark:bg-violet-900/20 scale-105 shadow-lg'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                  }
                `}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <HardDrive className={`
                      w-6 h-6
                      ${entry.key === current.key
                        ? 'text-violet-600 dark:text-violet-400'
                        : 'text-slate-400'
                      }
                    `} />
                    <div>
                      <div className="font-mono font-bold text-slate-700 dark:text-slate-300">
                        "{entry.key}" : {entry.value}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Access time: {entry.accessTime}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {index === 0 && (
                      <span className="px-2 py-1 bg-violet-100 dark:bg-violet-900/40 text-violet-600 dark:text-violet-400 text-xs font-bold rounded">
                        MRU
                      </span>
                    )}
                    {index === sorted.length - 1 && sorted.length === current.capacity && (
                      <span className="px-2 py-1 bg-red-100 dark:bg-red-900/40 text-red-600 dark:text-red-400 text-xs font-bold rounded">
                        LRU
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Capacity Indicator */}
        <div className="flex items-center justify-center gap-2">
          {Array.from({ length: current.capacity }).map((_, i) => (
            <div
              key={i}
              className={`
                w-16 h-16 rounded-lg border-2 flex items-center justify-center font-bold
                ${i < current.cache.length
                  ? 'bg-violet-500 border-violet-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 border-slate-300 dark:border-slate-700 text-slate-400'
                }
              `}
            >
              {i < current.cache.length ? '✓' : '—'}
            </div>
          ))}
        </div>

        {/* Description */}
        <div className="text-center">
          <p className="text-lg font-semibold text-slate-700 dark:text-slate-300">
            {current.description}
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Step {currentStep + 1} of {steps.length} | Size: {current.cache.length}/{current.capacity}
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
            className="px-6 py-2 bg-violet-500 text-white rounded-lg hover:bg-violet-600 transition-colors flex items-center gap-2 font-semibold"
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
            className="bg-violet-500 h-2 rounded-full transition-all duration-300"
            style={{ width: `${((currentStep + 1) / steps.length) * 100}%` }}
          />
        </div>
      </div>
    </div>
  );
}
