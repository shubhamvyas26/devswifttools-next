---
title: Evaluating models honestly
summary: >-
  Choosing the right metric: accuracy, precision, recall, F1, ROC and PR
  curves, regression errors and calibration, plus data leakage, the bug that
  makes models look brilliant offline and fail in production.
status: published
updated: '2026-12-11'
level: intermediate
---

# Evaluating models honestly

A fraud model reaches 99% accuracy in its first week of development. Then someone checks what it predicts: "not fraud", for every single transaction. Only 1% of transactions are fraudulent, so always saying no is 99% accurate, and catches nothing.

A model is only as good as the number you judge it by. Pick a metric that matches what a mistake costs, measure it on data that looks like production, and make sure nothing from the future has leaked into your features.

## 99% accurate, catches nothing

![Flowchart: of 10,000 transactions, 100 are fraud; a model that says "never fraud" has 99% accuracy, which looks great, but 0% recall, missing every fraud](/diagrams/ai-eval/confusion.svg)

For classification, start from the **confusion matrix**: true positives, false positives, true negatives, false negatives. Then:

- **Precision**: of the cases flagged, how many were right? TP / (TP + FP). Matters when false alarms are costly, such as blocking legitimate payments.
- **Recall**: of the real cases, how many were caught? TP / (TP + FN). Matters when misses are costly, such as fraud or disease screening.
- **F1**: the harmonic mean of precision and recall, one number when both matter.

Most classifiers output a score, and you choose the **threshold**. Raising it trades recall for precision. Choose it from the business cost of each error, not at 0.5 by default.

- **ROC AUC** measures how well scores rank positives above negatives across all thresholds. On rare classes it can look flattering.
- **PR AUC** (average precision) focuses on the positive class and is more informative when positives are rare.

For regression: **MAE** (average absolute error, in the target's units, robust to outliers), **RMSE** (punishes big errors more), and **MAPE** (percentage error, misleading near zero).

**Calibration** asks whether a predicted 30% really happens 30% of the time. If you use probabilities for decisions such as pricing risk, check a calibration plot and fix it with Platt scaling or isotonic regression.

## Leakage: the future in your features

![Flowchart: to predict churn next month, a team uses the feature cancellation_reason, which is only filled after customers churn; the model reaches 0.99 AUC offline but is useless in production because the feature is empty at prediction time](/diagrams/ai-eval/leak.svg)

**Data leakage** is information in training that won't be available at prediction time. It produces suspiciously good offline results. Common sources:

- Features filled in after the outcome: a cancellation reason, a refund flag, an "account closed date".
- **Target leakage through aggregates**: "average order value" computed over all time, including the future.
- **Preprocessing on all data**: fitting a scaler, imputation or feature selection on the full dataset before splitting.
- **Duplicate or related rows** across train and test, like the support tickets in the first lesson.
- **Random splits of time series**, letting the model peek at later data.

Guard against it: build every feature **as of** the prediction time (point-in-time joins, which feature stores help with), split by time or group, put preprocessing inside a pipeline fitted only on training folds, and treat any surprisingly high score as a bug until proven otherwise.

## Offline is not online

Offline metrics estimate; production decides. Compare against a simple baseline, run a **shadow** deployment (predict without acting) to check inputs match, then an **A/B test** on the business metric you actually care about. Once live, monitor input **drift**, prediction distributions, and outcomes as labels arrive, and alert when they move.

## Questions interviewers ask

- **Why is accuracy misleading for imbalanced data?** Predicting the majority class scores high while catching nothing.
- **Precision versus recall?** Precision is how many flagged cases are right. Recall is how many real cases are caught.
- **ROC AUC or PR AUC for rare events?** PR AUC, because it focuses on the rare positive class.
- **What is data leakage?** Training on information unavailable at prediction time, which inflates offline scores.
- **How do you choose a classification threshold?** From the costs of false positives and false negatives, on validation data.
- **What is model calibration?** Whether predicted probabilities match observed frequencies.
