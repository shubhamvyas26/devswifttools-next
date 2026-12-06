import java.util.List;

// Before: a Square that is a kind of Rectangle breaks code written for rectangles.
class RectangleBefore {
    protected int width, height;

    RectangleBefore(int width, int height) {
        this.width = width;
        this.height = height;
    }

    void setWidth(int width) {
        this.width = width;
    }

    void setHeight(int height) {
        this.height = height;
    }

    int area() {
        return width * height;
    }
}

class SquareBefore extends RectangleBefore {
    SquareBefore(int side) {
        super(side, side);
    }

    @Override
    void setWidth(int width) {
        this.width = this.height = width;
    }

    @Override
    void setHeight(int height) {
        this.width = this.height = height;
    }
}

class Stretch {
    static int stretch(RectangleBefore rect) {
        rect.setWidth(5);
        rect.setHeight(4);
        return rect.area(); // 20 for a rectangle, 16 for a square
    }
}

// After: shapes promise only what every shape can keep.
interface Shape {
    int area();
}

record Rectangle(int width, int height) implements Shape {
    public int area() {
        return width * height;
    }
}

record Square(int side) implements Shape {
    public int area() {
        return side * side;
    }
}

class Shapes {
    static int totalArea(List<Shape> shapes) {
        int sum = 0;
        for (Shape s : shapes) sum += s.area();
        return sum;
    }
}

// --- tests ---
class Main {
    public static void main(String[] args) {
        if (Stretch.stretch(new RectangleBefore(1, 1)) != 20) throw new RuntimeException("rect");
        if (Stretch.stretch(new SquareBefore(1)) != 16) throw new RuntimeException("square");
        if (Shapes.totalArea(List.of(new Rectangle(5, 4), new Square(4))) != 36) throw new RuntimeException("total");
        if (Shapes.totalArea(List.of()) != 0) throw new RuntimeException("empty");
        System.out.println("ok");
    }
}
