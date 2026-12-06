from abc import ABC, abstractmethod


# Before: a Square that is a kind of Rectangle breaks code written for rectangles.
class RectangleBefore:
    def __init__(self, width, height):
        self.width = width
        self.height = height

    def set_width(self, width):
        self.width = width

    def set_height(self, height):
        self.height = height

    def area(self):
        return self.width * self.height


class SquareBefore(RectangleBefore):
    def __init__(self, side):
        super().__init__(side, side)

    def set_width(self, width):
        self.width = self.height = width

    def set_height(self, height):
        self.width = self.height = height


def stretch(rect):
    rect.set_width(5)
    rect.set_height(4)
    return rect.area()  # 20 for a rectangle, 16 for a square


# After: shapes promise only what every shape can keep.
class Shape(ABC):
    @abstractmethod
    def area(self): ...


class Rectangle(Shape):
    def __init__(self, width, height):
        self.width = width
        self.height = height

    def area(self):
        return self.width * self.height


class Square(Shape):
    def __init__(self, side):
        self.side = side

    def area(self):
        return self.side * self.side


def total_area(shapes):
    return sum(s.area() for s in shapes)

# --- tests ---
assert stretch(RectangleBefore(1, 1)) == 20
assert stretch(SquareBefore(1)) == 16  # the broken promise
assert total_area([Rectangle(5, 4), Square(4)]) == 36
assert total_area([]) == 0
print("ok")
