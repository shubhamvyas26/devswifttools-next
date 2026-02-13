"use client";

import { useState, useEffect } from "react";
import { Play, Pause, RotateCcw, Check, X } from "lucide-react";

interface Request {
  id: number;
  timestamp: number;
  allowed: boolean;
}

interface Step {
  tokens: number;
  maxTokens: number;
  requests: Request[];
  currentRequest?: Request;
  description: string;
}

export default function RateLimiterAnimation() {
  const [steps, setSteps] = useState<Step[]>([]);
  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  const MAX_TOKENS = 5;
  const REFILL_RATE = 1; // tokens per step

  useEffect(() => {
    const generatedSteps: Step[] = [];
    let tokens = MAX_TOKENS;
    const requests: Request[] = [];

    generatedSteps.push({
      tokens,
      maxTokens: MAX_TOKENS,
      requests: [],
      description: `Initialize token bucket with ${MAX_TOKENS} tokens`
    });

    // Simulate incoming requests
    const requestPattern = [1, 1, 1, 0, 1, 1, 1, 1, 0, 0, 1]; // 1 = request, 0 = refill

    requestPattern.forEach((hasRequest, index) => {
      if (hasRequest) {
        // Process request
        const request: Request = {
          id: requests.length + 1,
          timestamp: Date.now() + index * 1000,
          allowed: tokens > 0
        };

        if (tokens > 0) {
          tokens--;
          requests.push(request);
          generatedSteps.push({
            tokens,
            maxTokens: MAX_TOKENS,
            requests: [...requests],
            currentRequest: request,
            description: `Request #${request.id} ALLOWED - Token consumed (${tokens} remaining)`
          });
        } else {
          requests.push(request);
          generatedSteps.push({
            tokens,
            maxTokens: MAX_TOKENS,
            requests: [...requests],
            currentRequest: request,
            description: `Request #${request.id} REJECTED - No tokens available`
          });
        }
      } else {
        // Refill tokens
        if (tokens < MAX_TOKENS) {
          tokens = Math.min(tokens + REFILL_RATE, MAX_TOKENS);
          generatedSteps.push({
            tokens,
            maxTokens: MAX_TOKENS,
            requests: [...requests],
            description: `Refill: Added ${REFILL_RATE} token (${tokens}/${MAX_TOKENS})`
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
  const allowed = current.requests.filter(r => r.allowed).length;
  const rejected = current.requests.filter(r => !r.allowed).length;

  return (
    <div className="space-y-8">
      {/* Code Snippet */}
      <div className="bg-slate-900 dark:bg-slate-950 rounded-xl p-6 border border-slate-700">
        <div className="text-xs text-slate-400 mb-2 font-mono">Go</div>
        <pre className="text-sm text-slate-200 font-mono overflow-x-auto">
{`type TokenBucket struct {
    tokens      int
    maxTokens   int
    refillRate  int
    lastRefill  time.Time
    mu          sync.Mutex
}

func (tb *TokenBucket) AllowRequest() bool {
    tb.mu.Lock()
    defer tb.mu.Unlock()

    // Refill tokens based on time elapsed
    now := time.Now()
    elapsed := now.Sub(tb.lastRefill).Seconds()
    tokensToAdd := int(elapsed * float64(tb.refillRate))

    tb.tokens = min(tb.tokens + tokensToAdd, tb.maxTokens)
    tb.lastRefill = now

    // Check if request can be allowed
    if tb.tokens > 0 {
        tb.tokens--
        return true
    }
    return false
}

// Usage
bucket := &TokenBucket{
    tokens: 5,
    maxTokens: 5,
    refillRate: 1,
}

if bucket.AllowRequest() {
    // Process request
} else {
    // Reject request (429 Too Many Requests)
}`}</pre>
      </div>

      {/* Visualization */}
      <div className="space-y-6">
        {/* Token Bucket */}
        <div className="flex flex-col items-center gap-4">
          <div className="text-center">
            <h3 className="text-lg font-bold text-slate-700 dark:text-slate-300 mb-2">
              Token Bucket
            </h3>
          </div>

          {/* Bucket Container */}
          <div className="relative w-64 h-48 border-4 border-red-500 rounded-b-3xl bg-gradient-to-b from-transparent to-red-50 dark:to-red-900/20">
            {/* Tokens */}
            <div className="absolute bottom-0 left-0 right-0 p-4">
              <div className="grid grid-cols-5 gap-2">
                {Array.from({ length: current.maxTokens }).map((_, index) => (
                  <div
                    key={index}
                    className={`
                      w-10 h-10 rounded-full border-2 transition-all duration-300
                      ${index < current.tokens
                        ? 'bg-red-500 border-red-600 shadow-lg scale-100'
                        : 'bg-slate-200 dark:bg-slate-700 border-slate-300 dark:border-slate-600 scale-90 opacity-50'
                      }
                    `}
                  />
                ))}
              </div>
            </div>

            {/* Token Count Label */}
            <div className="absolute top-4 left-0 right-0 text-center">
              <span className="text-3xl font-black text-red-600 dark:text-red-400">
                {current.tokens}/{current.maxTokens}
              </span>
            </div>
          </div>
        </div>

        {/* Current Request */}
        {current.currentRequest && (
          <div className={`
            p-4 rounded-lg border-2 transition-all duration-300
            ${current.currentRequest.allowed
              ? 'bg-green-50 dark:bg-green-900/20 border-green-500'
              : 'bg-red-50 dark:bg-red-900/20 border-red-500'
            }
          `}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                {current.currentRequest.allowed ? (
                  <Check className="w-6 h-6 text-green-600 dark:text-green-400" />
                ) : (
                  <X className="w-6 h-6 text-red-600 dark:text-red-400" />
                )}
                <span className="font-bold text-slate-700 dark:text-slate-300">
                  Request #{current.currentRequest.id}
                </span>
              </div>
              <span className={`
                px-3 py-1 rounded-full text-xs font-bold
                ${current.currentRequest.allowed
                  ? 'bg-green-500 text-white'
                  : 'bg-red-500 text-white'
                }
              `}>
                {current.currentRequest.allowed ? '200 OK' : '429 Too Many Requests'}
              </span>
            </div>
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-2 gap-4">
          <div className="p-4 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
            <div className="text-2xl font-black text-green-600 dark:text-green-400">{allowed}</div>
            <div className="text-sm text-slate-600 dark:text-slate-400">Allowed</div>
          </div>
          <div className="p-4 bg-red-50 dark:bg-red-900/20 rounded-lg border border-red-200 dark:border-red-800">
            <div className="text-2xl font-black text-red-600 dark:text-red-400">{rejected}</div>
            <div className="text-sm text-slate-600 dark:text-slate-400">Rejected</div>
          </div>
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
            className="px-6 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors flex items-center gap-2 font-semibold"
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
            className="bg-red-500 h-2 rounded-full transition-all duration-300"
            style={{ width: `${((currentStep + 1) / steps.length) * 100}%` }}
          />
        </div>
      </div>
    </div>
  );
}
