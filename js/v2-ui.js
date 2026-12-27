/* Small DOM helper: text is always set as text. */
window.pv2el = function (tag, props) {
  var n = document.createElement(tag), p = props || {};
  Object.keys(p).forEach(function (k) { if (k === 'class') n.className = p[k]; else if (k.slice(0, 2) === 'on') n.addEventListener(k.slice(2), p[k]); else n.setAttribute(k, p[k]); });
  Array.prototype.slice.call(arguments, 2).flat(9).forEach(function (c) { if (c !== null && c !== undefined && c !== false && c !== '') n.append(c); });
  return n;
};
