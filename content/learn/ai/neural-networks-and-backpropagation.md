---
title: Neural networks and backpropagation
summary: >-
  What a neural network computes, why non-linear activations matter, how
  backpropagation finds the gradient for millions of weights, and the
  practical tricks that make deep networks train: initialisation,
  normalisation, dropout and GPUs.
status: published
updated: '2026-12-11'
level: intermediate
---

# Neural networks and backpropagation

A student builds a ten-layer network in PyTorch to classify handwritten digits. It performs exactly like plain logistic regression, about 92%, no matter how many layers they add. They forgot the activation functions between the layers. Ten linear layers in a row multiply out to a single linear layer, so all that depth added nothing.

A neural network is a stack of simple steps: weighted sums followed by non-linear functions. Stack enough of them, train all the weights together with gradient descent, and they can learn almost any mapping from inputs to outputs, from pixels to digits, or from words to the next word.

## Layers of weighted sums and non-linearities

![Flowchart: an input of 784 pixel values passes through hidden layers that compute weights times inputs plus bias, then ReLU; the output layer gives 10 scores, turned into probabilities by softmax; the prediction is "7" at 94%](/diagrams/ai-nn/layers.svg)

Each **neuron** computes a weighted sum of its inputs plus a bias, then applies an **activation function**. A **layer** does this for many neurons at once, which is a matrix multiplication: `h = relu(W·x + b)`.

- **Activations** add the non-linearity that lets depth matter. **ReLU** (`max(0, x)`) is the classic default. Transformers use smooth variants like **GELU** and **SwiGLU**.
- The final layer depends on the task: **softmax** turns scores into probabilities for classification, a plain linear output predicts numbers.
- **Architectures** add structure suited to the data: **convolutional** layers share weights across image positions, and **transformers** use attention to relate items in a sequence (next lesson).

```python
import torch.nn as nn
model = nn.Sequential(
    nn.Flatten(),
    nn.Linear(784, 256), nn.ReLU(),
    nn.Linear(256, 10),          # softmax is inside the cross-entropy loss
)
```

## Backpropagation sends the error backwards

![Flowchart: the forward pass takes inputs through the layers to a prediction; the loss compares it with the label; the backward pass uses the chain rule to get a gradient for every weight; an optimiser step with AdamW updates all the weights](/diagrams/ai-nn/backprop.svg)

Training is the gradient descent of the last lesson, with millions or billions of weights. **Backpropagation** computes all their gradients efficiently: during the forward pass the framework records every operation, then it walks backwards applying the **chain rule**, reusing each layer's result for the layer before it. Computing every gradient costs only a small multiple of one forward pass.

In PyTorch, one training step is:

```python
loss = loss_fn(model(x), y)
optimizer.zero_grad()
loss.backward()      # backpropagation
optimizer.step()     # e.g. torch.optim.AdamW
```

## Making deep networks train

Early deep networks were notoriously hard to train: gradients **vanished** (shrank towards zero) or **exploded** through many layers. The fixes are now standard:

- **Careful initialisation** of weights (He or Xavier schemes), built into frameworks.
- **Residual connections**: each block adds its output to its input (`x + f(x)`), giving gradients a direct path through hundreds of layers.
- **Normalisation layers** (batch norm, layer norm, RMSNorm) keep activations in a stable range.
- **Gradient clipping** caps the size of updates.
- **Regularisation**: dropout (randomly zeroing activations in training), weight decay, data augmentation and early stopping.

## Hardware

Neural networks are mostly matrix multiplications, which **GPUs** and **TPUs** run thousands at a time. Training uses lower-precision numbers (bfloat16, and FP8 on recent hardware) for speed and memory, and large models are split across many GPUs. For your own projects, `torch.compile` speeds up training, and a pretrained model fine-tuned on your data almost always beats training from scratch.

## Questions interviewers ask

- **Why do neural networks need non-linear activations?** Without them, any stack of layers collapses into a single linear function.
- **What is backpropagation?** Using the chain rule, from the output back to the input, to compute the gradient of the loss for every weight.
- **What are vanishing gradients and how are they fixed?** Gradients shrinking through many layers. Residual connections, normalisation, good initialisation and ReLU-style activations fix them.
- **What does dropout do?** Randomly disables activations during training, so the network can't rely on any single path, which reduces overfitting.
- **Why are GPUs used for deep learning?** They run the huge numbers of parallel matrix multiplications that dominate training and inference.
