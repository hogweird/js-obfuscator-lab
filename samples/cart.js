// tiny shopping cart: objects, switch, try/catch
function makeCart() {
  return { items: [], coupon: null };
}

function addItem(cart, name, price, qty) {
  if (price < 0) throw new Error("negative price for " + name);
  cart.items.push({ name: name, price: price, qty: qty });
}

function discount(code, subtotal) {
  switch (code) {
    case "TENOFF":
      return subtotal * 0.1;
    case "FIVE":
      return 5;
    case null:
      return 0;
    default:
      throw new Error("unknown coupon " + code);
  }
}

function total(cart) {
  var subtotal = 0;
  for (var i = 0; i < cart.items.length; i++) {
    var it = cart.items[i];
    subtotal += it.price * it.qty;
  }
  var off = discount(cart.coupon, subtotal);
  var result = Math.round((subtotal - off) * 100) / 100;
  return result;
}

var cart = makeCart();
addItem(cart, "notebook", 3.5, 4);
addItem(cart, "pen", 1.2, 10);
console.log("plain total", total(cart));
cart.coupon = "TENOFF";
console.log("with coupon", total(cart));
cart.coupon = "BOGUS";
try {
  total(cart);
} catch (e) {
  console.log("failed:", e.message);
}
try {
  addItem(cart, "ghost", -1, 1);
} catch (e) {
  console.log("failed:", e.message);
}
