---
title: What machine learning is
summary: >-
  Learning rules from examples instead of writing them: supervised and
  unsupervised learning, features and labels, splitting data honestly, and
  the overfitting trade-off that every model lives with.
status: published
updated: '2026-12-11'
level: beginner
---

# What machine learning is

A team builds a model that predicts which support tickets are urgent. On their test data it's 96% accurate. In production it's barely better than guessing. The test tickets were picked at random from the same months as the training tickets, and many were near-duplicates of training examples: the same customer, the same outage, nearly the same words. The model had memorised the outages, not learned what urgency looks like.

Machine learning is writing software by example: instead of coding rules, you show an algorithm many inputs with the right answers and let it find the rules. That works remarkably well, but only if you're honest about one question: how will it do on data it has never seen?

## The main kinds of learning

- **Supervised learning**: examples come with the answer (the **label**). **Classification** predicts a category (spam or not, which product), **regression** predicts a number (price, delivery time). Most business ML is this.
- **Unsupervised learning**: no labels. Find structure: **clustering** customers into segments, **anomaly detection**, reducing many columns to a few with dimensionality reduction.
- **Self-supervised learning**: the data labels itself, like predicting the next word of a text. This is how large language models are pretrained, on trillions of words with no human labels.
- **Reinforcement learning**: learn by acting and receiving rewards. Used for games and robotics, and to fine-tune language models with human or automated feedback.

The inputs are **features**: numbers the model can use, such as ticket length, the customer's plan, or word counts. Choosing and cleaning features used to be most of the work. Deep learning learns features from raw text, images and audio itself, but for **tabular** business data, hand-made features with **gradient-boosted trees** (XGBoost, LightGBM, CatBoost) are still usually the strongest and simplest choice.

## Train, validate, test

![Flowchart: 100,000 labelled examples are split into a training set of 70%, which the model learns from; a validation set of 15%, used to choose models and settings; and a test set of 15%, touched once, at the end](/diagrams/ai-ml/split.svg)

You can't judge a model on the data it learned from. Split the data:

- **Training set**: the model fits its parameters to this.
- **Validation set**: compare models and tune settings (**hyperparameters**) like tree depth or learning rate. Or use **cross-validation**, rotating which part is held out.
- **Test set**: used once, at the very end, for an honest estimate. If you keep tuning against it, it stops being honest.

The split must match how the model will be used. For the ticket model, that means splitting **by time** (train on older tickets, test on newer) and keeping all tickets from one customer or incident on the same side. Random splits of time-ordered or grouped data overstate accuracy, sometimes wildly.

## Underfitting and overfitting

![Flowchart: an underfit model is too simple and does badly on training and new data; adding capacity gives a good fit that learns the pattern and does well on new data; too much capacity overfits, memorising noise so it is great on training data and bad on new data](/diagrams/ai-ml/fit.svg)

- **Underfitting**: the model is too simple to capture the pattern. Training and validation scores are both poor. Add better features or a more flexible model.
- **Overfitting**: the model memorises noise and quirks of the training data. Training scores are excellent, validation scores much worse. Fixes: more data, a simpler model, **regularisation** (penalising large weights), early stopping, and augmentation.

Watching the gap between training and validation scores is the most useful diagnostic in machine learning.

## Before you build a model

- Is there a simple rule or heuristic baseline? Measure it first. Many projects never beat it.
- Do you have labels, and are they correct? Models learn label errors too.
- What does a wrong prediction cost, and in which direction?
- Will the inputs at prediction time match the training data? The world changes (**drift**), so plan to monitor and retrain.

## Questions interviewers ask

- **Supervised versus unsupervised learning?** Learning from labelled examples, versus finding structure in unlabelled data.
- **Why do you need a separate test set?** To estimate performance on unseen data. Tuning on it makes the estimate optimistic.
- **What is overfitting and how do you spot it?** Memorising training data. Training scores are much better than validation scores.
- **How would you split time-series data?** By time: train on the past, validate and test on later periods.
- **What would you try first for tabular data?** A simple baseline, then gradient-boosted trees.
