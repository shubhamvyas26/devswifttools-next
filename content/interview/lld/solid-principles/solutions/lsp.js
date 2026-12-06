// Before: a Square that is a kind of Rectangle breaks code written for rectangles.
class RectangleBefore {
  constructor(width, height) {
    this.width = width;
    this.height = height;
  }

  setWidth(width) {
    this.width = width;
  }

  setHeight(height) {
    this.height = height;
  }

  area() {
    return this.width * this.height;
  }
}

class SquareBefore extends RectangleBefore {
  constructor(side) {
    super(side, side);
  }

  setWidth(width) {
    this.width = this.height = width;
  }

  setHeight(height) {
    this.width = this.height = height;
  }
}

function stretch(rect) {
  rect.setWidth(5);
  rect.setHeight(4);
  return rect.area(); // 20 for a rectangle, 16 for a square
}

// After: shapes promise only what every shape can keep.
class Rectangle {
  constructor(width, height) {
    this.width = width;
    this.height = height;
  }

  area() {
    return this.width * this.height;
  }
}

class Square {
  constructor(side) {
    this.side = side;
  }

  area() {
    return this.side * this.side;
  }
}

function totalArea(shapes) {
  return shapes.reduce((sum, s) => sum + s.area(), 0);
}

// --- tests ---
const ok = stretch(new RectangleBefore(1, 1)) === 20 && stretch(new SquareBefore(1)) === 16
  && totalArea([new Rectangle(5, 4), new Square(4)]) === 36 && totalArea([]) === 0;
if (!ok) throw new Error('failed');
console.log('ok');
