/**
 * Faithful port of Hadkaur's published smoke renderer.
 *
 * Source: https://demo.bravisthemes.com/hadkaur/wp-content/uploads/siteground-optimizer-assets/hadkaur-smoke.min.js?ver=1.0.0
 * The RawGit texture endpoint in that script now returns 404. The bundled PNG
 * is the same repository/branch/path retrieved from raw.githubusercontent.com;
 * provenance, dimensions, and SHA-256 are recorded alongside the asset.
 *
 * Do not delta-scale update(): the source advances particles once per frame.
 * Do not replace the half-alpha black fill with clearRect(): it creates the
 * original accumulated trail/backdrop. Canvas CSS remains owned by the theme.
 */
export const REFERENCE_SMOKE = Object.freeze({
  particleCount: 5,
  maxVelocity: 0.7,
  width: 1920,
  height: 400,
  imageOffset: 128,
  textureUrl: '/assets/reference-clouds.png',
});

/**
 * Prepare one reference canvas. No animation frames are scheduled internally.
 * `ready` resolves to {status:'ready'|'error'|'disposed', error?}; update() is a
 * no-op until the original image loads. No substitute is drawn on failure.
 * The first update/draw occurs synchronously in image.onload, like the source.
 * Call update() once per subsequent RAF and cleanup() before removing a canvas.
 */
export function createReferenceSmoke(canvas, {
  textureUrl = REFERENCE_SMOKE.textureUrl,
  random = Math.random,
  createImage = () => new Image(),
} = {}) {
  canvas.width = REFERENCE_SMOKE.width;
  canvas.height = REFERENCE_SMOKE.height;
  let context = canvas.getContext('2d');
  let image = null;
  let status = 'loading';
  let error = null;
  let settled = false;
  let resolveReady;
  const ready = new Promise(resolve => { resolveReady = resolve; });
  const randomBetween = (min, max) => random() * (max - min) + min;

  // Preserve the source's random call order: x, y, vx, vy for each particle.
  let particles = Array.from({ length: REFERENCE_SMOKE.particleCount }, () => ({
    x: randomBetween(0, REFERENCE_SMOKE.width),
    y: randomBetween(0, REFERENCE_SMOKE.height),
    vx: randomBetween(-REFERENCE_SMOKE.maxVelocity, REFERENCE_SMOKE.maxVelocity),
    vy: randomBetween(-REFERENCE_SMOKE.maxVelocity, REFERENCE_SMOKE.maxVelocity),
  }));

  function settle() {
    if (settled) return;
    settled = true;
    resolveReady(error ? { status, error } : { status });
  }

  function fail(message) {
    if (status === 'disposed') return;
    status = 'error';
    error = new Error(message);
    settle();
  }

  function update() {
    if (status !== 'ready') return false;

    // Source order is update ALL particles, fill the canvas, then draw ALL.
    // Boundary reflection deliberately does not clamp an overshooting position.
    for (const particle of particles) {
      particle.x += particle.vx;
      particle.y += particle.vy;
      if (particle.x >= REFERENCE_SMOKE.width || particle.x <= 0) particle.vx = -particle.vx;
      if (particle.y >= REFERENCE_SMOKE.height || particle.y <= 0) particle.vy = -particle.vy;
    }
    context.fillStyle = 'rgba(0, 0, 0, 0.5)';
    context.fillRect(0, 0, REFERENCE_SMOKE.width, REFERENCE_SMOKE.height);
    for (const particle of particles) {
      // Three-argument drawImage preserves the PNG's native 905×780 dimensions.
      context.drawImage(image, particle.x - REFERENCE_SMOKE.imageOffset, particle.y - REFERENCE_SMOKE.imageOffset);
    }
    return true;
  }

  function cleanup() {
    if (status === 'disposed') return;
    status = 'disposed';
    if (image) {
      image.onload = null;
      image.onerror = null;
    }
    image = null;
    context = null;
    particles = [];
    settle();
  }

  if (!context) {
    fail('The reference smoke canvas could not acquire a 2D context.');
  } else {
    try {
      image = createImage();
      image.onload = () => {
        if (status !== 'loading') return;
        status = 'ready';
        update();
        settle();
      };
      image.onerror = () => fail(`The original smoke texture could not be loaded: ${textureUrl}`);
      image.src = textureUrl;
    } catch (cause) {
      fail(`The reference smoke image could not be initialized: ${cause.message || cause}`);
    }
  }

  return {
    ready,
    update,
    cleanup,
    get status() { return status; },
    get error() { return error; },
  };
}
