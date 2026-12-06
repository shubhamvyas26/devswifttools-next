#include <memory>
#include <vector>

// Before: a Square that is a kind of Rectangle breaks code written for rectangles.
class RectangleBefore {
public:
    RectangleBefore(int width, int height) : width_(width), height_(height) {}
    virtual ~RectangleBefore() = default;
    virtual void setWidth(int width) { width_ = width; }
    virtual void setHeight(int height) { height_ = height; }
    int area() const { return width_ * height_; }

protected:
    int width_, height_;
};

class SquareBefore : public RectangleBefore {
public:
    explicit SquareBefore(int side) : RectangleBefore(side, side) {}
    void setWidth(int width) override { width_ = height_ = width; }
    void setHeight(int height) override { width_ = height_ = height; }
};

int stretch(RectangleBefore& rect) {
    rect.setWidth(5);
    rect.setHeight(4);
    return rect.area();  // 20 for a rectangle, 16 for a square
}

// After: shapes promise only what every shape can keep.
class Shape {
public:
    virtual ~Shape() = default;
    virtual int area() const = 0;
};

class Rectangle : public Shape {
public:
    Rectangle(int width, int height) : width_(width), height_(height) {}
    int area() const override { return width_ * height_; }

private:
    int width_, height_;
};

class Square : public Shape {
public:
    explicit Square(int side) : side_(side) {}
    int area() const override { return side_ * side_; }

private:
    int side_;
};

int totalArea(const std::vector<std::unique_ptr<Shape>>& shapes) {
    int sum = 0;
    for (const auto& s : shapes) sum += s->area();
    return sum;
}

// --- tests ---
#include <iostream>

int main() {
    RectangleBefore r(1, 1);
    SquareBefore sq(1);
    std::vector<std::unique_ptr<Shape>> shapes;
    shapes.push_back(std::make_unique<Rectangle>(5, 4));
    shapes.push_back(std::make_unique<Square>(4));
    bool ok = stretch(r) == 20 && stretch(sq) == 16 && totalArea(shapes) == 36 && totalArea({}) == 0;
    if (!ok) {
        std::cerr << "failed" << std::endl;
        return 1;
    }
    std::cout << "ok" << std::endl;
}
