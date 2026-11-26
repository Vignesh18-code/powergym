import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import { load } from 'cheerio';
import postcss from 'postcss';
import { transformWithEsbuild } from 'vite';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import * as contact from '../src/contact.js';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const originalHTML = read('./fixtures/home2.sections.original.html');
const originalCSS = read('./fixtures/home2.post3093.original.css');
const originalSwiper = read('./fixtures/home2.swiper.original.js');
const contactHTML = read('../src/content/Contact.html');
const instagramHTML = read('../src/content/Instagram.html');
const source = load(originalHTML);
const sourceContact = source('section[data-id="6a166e7"]');
const sourceInstagram = source('section[data-id="d11b3d5"]');
const normalizeText = value => value.replace(/\s+/g, ' ').trim();

async function renderedContact() {
  // Use Vite's existing JSX transformer and render the real component. This
  // checks the visible initial state after its form/accessible-button adapters,
  // rather than assuming the raw template is what React displays.
  const input = read('../src/components/ContactForm.jsx');
  const { code } = await transformWithEsbuild(input, 'ContactForm.jsx', { jsx: 'automatic', format: 'cjs' });
  const require = createRequire(import.meta.url);
  const module = { exports: {} };
  const componentRequire = id => {
    if (id === '../content/Contact.html?raw') return contactHTML;
    if (id === '../contact') return contact;
    if (id.endsWith('.css')) return {};
    return require(id);
  };
  new Function('require', 'module', 'exports', code)(componentRequire, module, module.exports);
  return load(renderToStaticMarkup(createElement(module.exports.default)));
}

function fieldContract($, root, { placeholders = false } = {}) {
  return root.find('input:not([type="hidden"]),textarea').map((_, element) => {
    const field = $(element);
    return {
      tag: element.tagName,
      name: field.attr('name'),
      type: field.attr('type'),
      size: field.attr('size'), rows: field.attr('rows'), cols: field.attr('cols'),
      maxlength: field.attr('maxlength'),
      classes: field.attr('class'),
      column: field.closest('[class*="col-lg-"]').attr('class'),
      initialText: element.tagName === 'textarea' ? field.text() : field.attr(placeholders ? 'placeholder' : 'value'),
    };
  }).get();
}

test('contact renders the source headings, copy, field order, dimensions, and initial field text', async () => {
  const rendered = await renderedContact();
  const actual = rendered('section[data-id="6a166e7"]');
  for (const selector of ['.pxl-item--title', '.pxl-item-text--svg-stroke', '.pxl-text-editor p']) {
    assert.deepEqual(
      actual.find(selector).map((_, element) => normalizeText(rendered(element).text())).get(),
      sourceContact.find(selector).map((_, element) => normalizeText(source(element).text())).get(),
      selector,
    );
  }
  assert.deepEqual(fieldContract(rendered, actual, { placeholders: true }), fieldContract(source, sourceContact));
  actual.find('input').each((_, element) => {
    assert.equal(rendered(element).attr('value'), undefined, 'source sample values become placeholders so visitors can type immediately');
  });
  const button = actual.find('button[type="submit"]');
  const visibleButton = button.clone();
  visibleButton.find('.wobble-accessible-label').remove();
  visibleButton.find('[style]').each((_, element) => {
    if (/(?:^|;)\s*display\s*:\s*none\s*(?:;|$)/.test(rendered(element).attr('style'))) rendered(element).remove();
  });
  assert.equal(normalizeText(visibleButton.text()), normalizeText(sourceContact.find('button[type="submit"]').text()));
  assert.equal(button.find('i').attr('class'), sourceContact.find('button[type="submit"] i').attr('class'));
  assert.equal(button.attr('data-animation'), sourceContact.find('button[type="submit"]').attr('data-animation'));
});

test('Instagram preserves every source image and overlay in the original order', () => {
  const actual = load(instagramHTML);
  const assets = new Map(JSON.parse(read('./asset-manifest.json')).map(asset => [asset.file, asset.url]));
  const slides = ($, root, local) => root.find('.pxl-swiper-slide').map((_, element) => {
    const slide = $(element);
    const image = slide.find('img');
    const src = image.attr('src');
    if (local) assert.ok(assets.has(src), `missing source mapping for ${src}`);
    return {
      src: local ? assets.get(src) : src,
      width: image.attr('width'), height: image.attr('height'),
      alt: image.attr('alt'), title: image.attr('title'),
      subtitle: normalizeText(slide.find('.pxl-content-subtitle').text()),
      titleText: normalizeText(slide.find('.pxl-content-title').text()),
      icon: slide.find('.pxl-content-icon i').attr('class'),
      imageLink: slide.find('.pxl-item--inner > a').attr('href'),
    };
  }).get();
  assert.deepEqual(slides(actual, actual('section'), true), slides(source, sourceInstagram, false));
  assert.deepEqual(
    JSON.parse(actual('.pxl-swiper-container').attr('data-settings')),
    JSON.parse(sourceInstagram.find('.pxl-swiper-container').attr('data-settings')),
  );
});

function originalGalleryOptions() {
  const callbacks = new Map();
  let options;
  const window = {};
  const wrap = selection => ({
    length: selection.length,
    find: selector => wrap(selection.find(selector)),
    parents: selector => wrap(selection.parents(selector)),
    data: name => name === undefined ? selection.data() : selection.data(name),
    each(callback) { selection.each((_, element) => callback.call(element)); return this; },
    addClass() { return this; },
    on() { return this; },
  });
  const jquery = target => target === window
    ? { on(_event, callback) { callback(); } }
    : wrap(source(target));
  vm.runInNewContext(originalSwiper, {
    jQuery: jquery, window, document: { querySelector: () => null },
    setTimeout() {},
    elementorFrontend: { config: { breakpoints: {} }, hooks: { addAction: (name, callback) => callbacks.set(name, callback) } },
    Swiper: class { constructor(_element, params) { options = params; } },
  });
  const widget = sourceInstagram.find('[data-widget_type="pxl_gallery_carousel.default"]');
  callbacks.get('frontend/element_ready/pxl_gallery_carousel.default')(wrap(widget), jquery);
  assert.ok(options, 'the published initializer must construct the gallery');
  return options;
}

function actualGalleryOptions({ viewportWidth = 1440, containerWidth = 1430 } = {}) {
  const actual = load(instagramHTML);
  const container = actual('.pxl-swiper-container');
  const element = {
    dataset: { settings: container.attr('data-settings') },
    clientWidth: containerWidth,
    querySelector: selector => container.find(selector).length ? {} : null,
    closest: selector => container.closest(selector).length ? {} : null,
    parentElement: { querySelector: () => null },
  };
  const hook = read('../src/useMotion.js');
  const start = hook.indexOf('const swipers =');
  const end = hook.indexOf('const revealElements =', start);
  assert.ok(start >= 0 && end > start, 'run the actual hook carousel factory');
  const build = new Function('document', 'window', 'Swiper', 'reduced', `${hook.slice(start, end)}; return swipers;`);
  const entries = build(
    { querySelectorAll: () => [element] }, { innerWidth: viewportWidth },
    class { constructor(_element, params) { this.params = params; } }, false,
  );
  return entries[0].instance.params;
}

function effectiveSlides(options, width) {
  const points = Object.keys(options.breakpoints).map(Number).filter(point => point <= width).sort((a, b) => a - b);
  const override = points.length ? options.breakpoints[points.at(-1)] : {};
  return {
    visible: Number(override.slidesPerView ?? options.slidesPerView),
    advance: Number(override.slidesPerGroup ?? options.slidesPerGroup),
  };
}

test('actual gallery motion matches the published initializer at every responsive boundary', () => {
  const expected = originalGalleryOptions();
  const actual = actualGalleryOptions();
  for (const key of ['direction', 'effect', 'wrapperClass', 'slideClass', 'loop', 'autoplay', 'speed', 'spaceBetween', 'watchSlidesProgress', 'watchSlidesVisibility']) {
    assert.equal(actual[key], expected[key], key);
  }
  assert.equal(Number(actual.slidesPerColumn), Number(expected.slidesPerColumn));
  assert.equal(actual.width, undefined, 'desktop Instagram lets Swiper measure its own full width');
  assert.equal(actual.pagination.enabled, false);
  assert.equal(sourceInstagram.find('.pxl-swiper-dots,.pxl-swiper-arrow-next,.pxl-swiper-arrow-prev').length, 0);
  const widths = new Set([0, 2000]);
  for (const point of Object.keys(expected.breakpoints).map(Number)) {
    widths.add(point);
    if (point > 0) widths.add(point - 1);
  }
  for (const width of widths) {
    assert.deepEqual(effectiveSlides(actual, width), effectiveSlides(expected, width), `${width}px`);
  }
});

test('gallery width matches the independently observed fresh-load reference at desktop, tablet, and mobile', () => {
  const observations = JSON.parse(read('./fixtures/home2.gallery-measurements.json'));
  const reference = originalGalleryOptions();
  for (const measurement of observations.measurements) {
    const actual = actualGalleryOptions(measurement);
    const { visible } = effectiveSlides(reference, measurement.viewportWidth);
    const computedSlideWidth = (actual.width ?? measurement.containerWidth) / visible;
    assert.equal(computedSlideWidth, measurement.slideWidth, `${measurement.viewportWidth}px fresh load`);
  }
});

function cssRules(css, include = () => true) {
  const rules = [];
  postcss.parse(css).walkRules(rule => {
    if (!include(rule)) return;
    const context = [];
    for (let parent = rule.parent; parent && parent.type !== 'root'; parent = parent.parent) {
      if (parent.type === 'atrule') context.unshift({ name: parent.name, params: parent.params });
    }
    rules.push({
      selector: rule.selector,
      context,
      declarations: rule.nodes.filter(node => node.type === 'decl').map(node => ({ property: node.prop, value: node.value, important: Boolean(node.important) })),
    });
  });
  return rules;
}

test('all 21 scoped CSS rules retain source declaration order and media-query conditions', () => {
  const ids = source('[data-id]').map((_, element) => source(element).attr('data-id')).get();
  const relevant = new RegExp(`\\.elementor-element-(?:${ids.join('|')})(?![\\w-])`);
  const expected = cssRules(originalCSS, rule => relevant.test(rule.selector));
  const actual = cssRules(read('../public/assets/595650c3-home2-contact-instagram.css'));
  assert.equal(expected.length, 21, 'the original page defines 21 rules for the retained sections');
  assert.deepEqual(actual, expected, 'spacing, typography, gallery gutters, and every responsive override are copied exactly');
});

test('the retained source excerpts and complete stylesheet match recorded provenance', () => {
  for (const entry of JSON.parse(read('./fixtures/home2.sources.json'))) {
    const bytes = readFileSync(new URL(`./fixtures/${entry.file}`, import.meta.url));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), entry.sha256, entry.file);
  }
});
