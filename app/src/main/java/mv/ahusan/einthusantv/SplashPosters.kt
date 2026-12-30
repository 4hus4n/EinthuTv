package mv.ahusan.einthusantv

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.os.Handler
import android.os.Looper
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

/**
 * Keeps small copies of recent movie posters on the device, so the next splash
 * screen can show a wall of real posters straight away (before anything loads).
 */
object SplashPosters {

    private const val MAX = 36
    private const val WIDTH = 200
    private val io = Executors.newSingleThreadExecutor()
    private val main = Handler(Looper.getMainLooper())
    private val pending = LinkedHashSet<String>()
    private var saveQueued = false
    private var savedThisRun = false

    private fun dir(ctx: Context) = File(ctx.filesDir, "splash")

    /** Reads the saved posters off the main thread, then hands them back on it. */
    fun load(ctx: Context, done: (List<Bitmap>) -> Unit) {
        val d = dir(ctx)
        io.execute {
            val list = (d.listFiles { f -> f.name.endsWith(".jpg") } ?: emptyArray())
                .sortedBy { it.name }
                .mapNotNull { try { BitmapFactory.decodeFile(it.path) } catch (e: Exception) { null } }
            main.post { done(list) }
        }
    }

    /** Called as Home's rows load. Saves once per app run, a few seconds after the first movies arrive. */
    fun offer(ctx: Context, movies: List<Movie>) {
        if (savedThisRun) return
        movies.forEach { m ->
            if (pending.size < MAX && m.poster.isNotBlank() && !m.poster.contains("default-img")) pending.add(m.poster)
        }
        if (saveQueued || pending.isEmpty()) return
        saveQueued = true
        val app = ctx.applicationContext
        main.postDelayed({ save(app) }, 8000)
    }

    private fun save(ctx: Context) {
        savedThisRun = true
        val urls = pending.toList()
        io.execute {
            val tmp = File(ctx.filesDir, "splash_new").apply { deleteRecursively(); mkdirs() }
            var n = 0
            for (u in urls) {
                val bmp = fetch(u) ?: continue
                try {
                    File(tmp, "p_%02d.jpg".format(n)).outputStream().use { bmp.compress(Bitmap.CompressFormat.JPEG, 78, it) }
                    n++
                } catch (e: Exception) { }
                bmp.recycle()
            }
            if (n >= 8) {           // only replace the old set with a decent new one
                val d = dir(ctx)
                d.deleteRecursively()
                tmp.renameTo(d)
            } else tmp.deleteRecursively()
        }
    }

    private fun fetch(url: String): Bitmap? = try {
        val conn = (URL(url).openConnection() as HttpURLConnection).apply {
            connectTimeout = 10_000
            readTimeout = 15_000
            setRequestProperty("Referer", "https://einthusan.tv/")
            setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android 11; TV) AppleWebKit/537.36 Chrome/120 Safari/537.36")
        }
        val bytes = conn.inputStream.use { it.readBytes() }
        conn.disconnect()
        val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeByteArray(bytes, 0, bytes.size, bounds)
        var sample = 1
        while (bounds.outWidth / (sample * 2) >= WIDTH) sample *= 2
        val raw = BitmapFactory.decodeByteArray(bytes, 0, bytes.size, BitmapFactory.Options().apply { inSampleSize = sample })
        if (raw != null && raw.width > WIDTH) {
            val scaled = Bitmap.createScaledBitmap(raw, WIDTH, raw.height * WIDTH / raw.width, true)
            if (scaled != raw) raw.recycle()
            scaled
        } else raw
    } catch (e: Exception) { null }
}
