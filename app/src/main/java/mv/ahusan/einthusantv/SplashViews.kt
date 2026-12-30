package mv.ahusan.einthusantv

import android.animation.ValueAnimator
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapShader
import android.graphics.Canvas
import android.graphics.Matrix
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RadialGradient
import android.graphics.RectF
import android.graphics.Shader
import android.util.AttributeSet
import android.view.View
import android.view.animation.LinearInterpolator

/** Splash background: a dim, tilted wall of real movie posters (or poster shapes before any are saved) that slowly drifts, darker at the edges. */
class PosterWallView @JvmOverloads constructor(ctx: Context, attrs: AttributeSet? = null) : View(ctx, attrs) {

    private val hues = intArrayOf(
        0xFF5A1A26.toInt(), 0xFF1F3B4D.toInt(), 0xFF4A3419.toInt(), 0xFF2D1F4A.toInt(),
        0xFF173D33.toInt(), 0xFF6B2A1F.toInt(), 0xFF3A2A2A.toInt(), 0xFF20304A.toInt()
    )
    private val tile = Paint(Paint.ANTI_ALIAS_FLAG)
    private val shade = Paint(Paint.ANTI_ALIAS_FLAG)
    private val rect = RectF()
    private var drift = 0f
    private val shaders = HashMap<Int, Shader>()
    private var animator: ValueAnimator? = null

    private var posters: List<Bitmap> = emptyList()
    private val posterShaders = HashMap<Int, BitmapShader>()
    private val m = Matrix()

    /** Real poster thumbnails saved from the last visit. Empty = coloured shapes. */
    fun setPosters(list: List<Bitmap>) {
        posters = list
        posterShaders.clear()
        invalidate()
    }

    fun start() {
        animator?.cancel()
        animator = ValueAnimator.ofFloat(0f, 1f).apply {
            duration = 14_000
            interpolator = LinearInterpolator()
            repeatCount = ValueAnimator.INFINITE
            repeatMode = ValueAnimator.REVERSE
            addUpdateListener { drift = it.animatedValue as Float; invalidate() }
            start()
        }
    }

    fun stop() { animator?.cancel(); animator = null }

    override fun onDetachedFromWindow() { stop(); super.onDetachedFromWindow() }

    override fun onSizeChanged(w: Int, h: Int, ow: Int, oh: Int) {
        shaders.clear()
        shade.shader = RadialGradient(
            w / 2f, h / 2f, maxOf(w, h) * 0.62f,
            intArrayOf(0x33000000, 0xEB000000.toInt()), floatArrayOf(0f, 1f), Shader.TileMode.CLAMP
        )
    }

    override fun onDraw(c: Canvas) {
        val w = width.toFloat(); val h = height.toFloat()
        if (w == 0f) return
        val cols = 12
        val gap = w * 0.008f
        val tw = (w * 1.6f - gap * (cols - 1)) / cols
        val th = tw * 1.5f
        val rows = (h * 2.2f / (th + gap)).toInt() + 2
        val radius = tw * 0.05f

        c.save()
        c.rotate(-10f, w / 2, h / 2)
        c.translate(-w * 0.3f - drift * w * 0.08f, -h * 0.6f + drift * h * 0.04f)
        for (r in 0 until rows) for (col in 0 until cols) {
            val i = r * cols + col
            val x = col * (tw + gap); val y = r * (th + gap)
            rect.set(x, y, x + tw, y + th)
            if (posters.isNotEmpty()) {
                // Spread the posters so neighbours differ, then fit each one to its tile (center-crop)
                val pi = (i * 7 + r * 5) % posters.size
                val bmp = posters[pi]
                val sh = posterShaders.getOrPut(pi) { BitmapShader(bmp, Shader.TileMode.CLAMP, Shader.TileMode.CLAMP) }
                val sc = maxOf(tw / bmp.width, th / bmp.height)
                m.setScale(sc, sc)
                m.postTranslate((tw - bmp.width * sc) / 2f, (th - bmp.height * sc) / 2f)
                sh.setLocalMatrix(m)
                tile.shader = sh
                c.save(); c.translate(x, y); rect.offsetTo(0f, 0f)
                c.drawRoundRect(rect, radius, radius, tile)
                c.restore()
                continue
            }
            tile.shader = shaders.getOrPut(i) {
                val a = hues[(i * 7 + (i shr 2)) % hues.size]
                val b = hues[(i * 3 + 1) % hues.size]
                LinearGradient(0f, 0f, tw * 0.35f, th, intArrayOf(a, b, 0xFF000000.toInt()), floatArrayOf(0f, 0.7f, 1f), Shader.TileMode.CLAMP)
            }
            c.save(); c.translate(x, y); rect.offsetTo(0f, 0f)
            c.drawRoundRect(rect, radius, radius, tile)
            c.restore()
        }
        c.restore()
        c.drawRect(0f, 0f, w, h, shade)   // vignette
    }
}

/** The splash icon: a red play button with a ring that draws itself around it. */
class RingPlayView @JvmOverloads constructor(ctx: Context, attrs: AttributeSet? = null) : View(ctx, attrs) {

    private val red = 0xFFE53935.toInt()
    private val ring = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; color = red; strokeCap = Paint.Cap.ROUND }
    private val fill = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL_AND_STROKE; color = red; strokeJoin = Paint.Join.ROUND }
    private val tri = Path()
    private val oval = RectF()

    /** 0..1 — how much of the ring is drawn. */
    var ringProgress = 0f
        set(v) { field = v; invalidate() }

    override fun onDraw(c: Canvas) {
        val s = minOf(width, height).toFloat()
        if (s == 0f) return
        val u = s / 72f                       // same 72-unit grid as the preview's SVG
        ring.strokeWidth = 4f * u
        fill.strokeWidth = 4f * u
        val ox = (width - s) / 2f; val oy = (height - s) / 2f
        oval.set(ox + 2f * u, oy + 2f * u, ox + 70f * u, oy + 70f * u)
        if (ringProgress > 0f) c.drawArc(oval, -90f, 360f * ringProgress, false, ring)
        tri.reset()
        tri.moveTo(ox + 29f * u, oy + 22f * u)
        tri.lineTo(ox + 29f * u, oy + 50f * u)
        tri.lineTo(ox + 51f * u, oy + 36f * u)
        tri.close()
        c.drawPath(tri, fill)
    }
}
