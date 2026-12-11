---
title: Linear models and gradient descent
summary: >-
  The algorithm under almost all modern machine learning: predict, measure
  the loss, follow the gradient downhill. Linear and logistic regression,
  learning rates, mini-batches, feature scaling and regularisation.
status: published
updated: '2026-12-11'
level: intermediate
---

# Linear models and gradient descent

A developer trains a model to predict house prices from size in square feet and number of bedrooms. The loss goes to infinity within a few steps. Lowering the learning rate makes training crawl for hours. The problem is neither: size is in the thousands, bedrooms are 1 to 5, so one weight needs tiny steps and the other big ones, and no single learning rate suits both. Scaling the features to similar ranges fixes it in seconds.

Gradient descent is the algorithm behind linear regression, neural networks and large language models alike. Understanding it on a simple linear model explains most of the training problems you'll meet on big ones.

## Linear and logistic regression

A **linear model** predicts a weighted sum of the features plus a bias: `price = w1·size + w2·bedrooms + b`. Training means finding the weights that make predictions closest to the true values, measured by a **loss function**, usually **mean squared error** for numbers.

**Logistic regression** is the classification version. It passes the weighted sum through a **sigmoid** to get a probability between 0 and 1, and uses **cross-entropy** (log loss) as the loss. It's fast, interpretable, and a strong baseline for many problems. Its weights tell you how each feature pushes the prediction.

## Gradient descent in four steps

![Flowchart: predict with ŷ = w·x + b; compute the loss, how wrong it is, with mean squared error; compute the gradient, which way each weight should move; update each weight as w minus learning rate times gradient. Repeat over many batches of data until the loss stops improving](/diagrams/ai-gd/loop.svg)

The **gradient** is the vector of partial derivatives of the loss with respect to each weight: which direction increases the loss fastest. Stepping the opposite way decreases it. Repeat, and the weights roll downhill to a minimum.

```python
for epoch in range(100):
    for x, y in batches(data, size=64):
        pred = x @ w + b
        err = pred - y
        w -= lr * (x.T @ err) / len(y)   # gradient of mean squared error (up to a factor of 2)
        b -= lr * err.mean()
```

- **Mini-batches**: computing the gradient on a small random batch (32 to a few thousand examples) instead of the whole dataset is far faster per step, and the noise even helps escape poor regions. This is **stochastic gradient descent** (SGD).
- An **epoch** is one pass over the training data.
- Libraries compute gradients for you (**automatic differentiation** in PyTorch and JAX), so in practice you only write the model and the loss.

## The learning rate decides everything

![Flowchart: a learning rate that is too small is slow, taking millions of tiny steps; about right makes the loss fall steadily; too large overshoots so the loss jumps or explodes](/diagrams/ai-gd/lr.svg)

The **learning rate** is the most important setting. Try values a factor of 3–10 apart (0.1, 0.03, 0.01, 0.003) and plot the loss curves. Common practice adds a short **warm-up** followed by a gradually decaying **schedule**, such as cosine decay.

Optimisers improve on plain SGD: **momentum** smooths the steps, and **Adam** and **AdamW** adapt the step size for each weight. AdamW is the default for neural networks.

## Making it train well

- **Scale features**: standardise each to mean 0 and standard deviation 1, using statistics from the training set only. That was the house-price fix.
- **Regularise**: **L2** (ridge, or weight decay) penalises large weights. **L1** (lasso) pushes useless weights to exactly zero, selecting features.
- **Encode categories** with one-hot encoding or embeddings, never as arbitrary integers like `city = 17`.
- **Watch both curves**: training loss falling while validation loss rises means overfitting, so stop early.

## Questions interviewers ask

- **What is gradient descent?** Repeatedly moving parameters a small step against the gradient of the loss to reduce it.
- **What happens if the learning rate is too high or too low?** Too high diverges or oscillates. Too low trains very slowly.
- **Why use mini-batches?** Much cheaper steps, and noise that helps optimisation.
- **Why scale features?** So all weights need similar step sizes and gradient descent converges quickly.
- **L1 versus L2 regularisation?** L1 drives some weights to zero. L2 shrinks all weights smoothly.
- **Linear versus logistic regression?** Linear predicts a number. Logistic predicts a probability for a class.
