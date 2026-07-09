"""
Small ordinary-least-squares predictor over each road's recent vehicle
counts. Deliberately simple -- linear regression on the last N logged
decisions, no external ML dependency -- so it's something you can derive
on a whiteboard in a viva, unlike an LSTM trained on data we don't have.
"""


def linear_regression_predict(y: list[float]) -> float:
    n = len(y)
    if n == 0:
        return 0.0
    if n == 1:
        return y[0]

    xs = list(range(n))
    x_mean = sum(xs) / n
    y_mean = sum(y) / n

    num = sum((xs[i] - x_mean) * (y[i] - y_mean) for i in range(n))
    den = sum((xs[i] - x_mean) ** 2 for i in range(n))
    slope = num / den if den else 0.0
    intercept = y_mean - slope * x_mean

    next_x = n
    return max(0.0, slope * next_x + intercept)
