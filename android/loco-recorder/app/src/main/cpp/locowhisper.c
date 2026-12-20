// JNI bridge between LocoRecorder's Whisper.java and whisper.cpp.
#include <jni.h>
#include <stdbool.h>
#include <stdint.h>
#include <stdlib.h>
#include <string.h>

#include "whisper.h"

static volatile int g_progress = 0;
static volatile int g_abort = 0;

static void on_progress(struct whisper_context *ctx, struct whisper_state *state, int progress, void *user_data) {
    (void) ctx; (void) state; (void) user_data;
    g_progress = progress;
}

static bool on_abort(void *user_data) {
    (void) user_data;
    return g_abort != 0;
}

JNIEXPORT jlong JNICALL
Java_com_mlococo_locorecorder_Whisper_nInit(JNIEnv *env, jclass cls, jstring path) {
    (void) cls;
    const char *p = (*env)->GetStringUTFChars(env, path, NULL);
    struct whisper_context_params cp = whisper_context_default_params();
    cp.use_gpu = false;
    struct whisper_context *ctx = whisper_init_from_file_with_params(p, cp);
    (*env)->ReleaseStringUTFChars(env, path, p);
    return (jlong) (intptr_t) ctx;
}

JNIEXPORT void JNICALL
Java_com_mlococo_locorecorder_Whisper_nFree(JNIEnv *env, jclass cls, jlong handle) {
    (void) env; (void) cls;
    if (handle) whisper_free((struct whisper_context *) (intptr_t) handle);
}

JNIEXPORT jint JNICALL
Java_com_mlococo_locorecorder_Whisper_nProgress(JNIEnv *env, jclass cls) {
    (void) env; (void) cls;
    return g_progress;
}

JNIEXPORT void JNICALL
Java_com_mlococo_locorecorder_Whisper_nAbort(JNIEnv *env, jclass cls) {
    (void) env; (void) cls;
    g_abort = 1;
}

// Returns the transcript as UTF-8 bytes (Java decodes them), or null on failure.
JNIEXPORT jbyteArray JNICALL
Java_com_mlococo_locorecorder_Whisper_nTranscribe(JNIEnv *env, jclass cls, jlong handle,
                                                   jfloatArray samples, jint threads, jstring prompt) {
    (void) cls;
    struct whisper_context *ctx = (struct whisper_context *) (intptr_t) handle;
    if (!ctx) return NULL;

    struct whisper_full_params wp = whisper_full_default_params(WHISPER_SAMPLING_GREEDY);
    wp.n_threads = threads;
    wp.language = "en";
    wp.translate = false;
    wp.no_context = true;
    wp.single_segment = false;
    wp.print_progress = false;
    wp.print_realtime = false;
    wp.print_timestamps = false;
    wp.print_special = false;
    wp.suppress_blank = true;
    wp.progress_callback = on_progress;
    wp.progress_callback_user_data = NULL;
    wp.abort_callback = on_abort;
    wp.abort_callback_user_data = NULL;

    const char *pr = prompt ? (*env)->GetStringUTFChars(env, prompt, NULL) : NULL;
    wp.initial_prompt = pr;
    g_progress = 0;
    g_abort = 0;

    jsize n = (*env)->GetArrayLength(env, samples);
    jfloat *data = (*env)->GetFloatArrayElements(env, samples, NULL);
    int rc = whisper_full(ctx, wp, data, n);
    (*env)->ReleaseFloatArrayElements(env, samples, data, JNI_ABORT);
    if (pr) (*env)->ReleaseStringUTFChars(env, prompt, pr);
    if (rc != 0) return NULL;

    int ns = whisper_full_n_segments(ctx);
    size_t total = 0;
    for (int i = 0; i < ns; i++) total += strlen(whisper_full_get_segment_text(ctx, i)) + 1;
    char *buf = (char *) malloc(total + 1);
    if (!buf) return NULL;
    size_t pos = 0;
    for (int i = 0; i < ns; i++) {
        const char *t = whisper_full_get_segment_text(ctx, i);
        size_t len = strlen(t);
        memcpy(buf + pos, t, len);
        pos += len;
        buf[pos++] = '\n';
    }
    jbyteArray out = (*env)->NewByteArray(env, (jsize) pos);
    if (out) (*env)->SetByteArrayRegion(env, out, 0, (jsize) pos, (const jbyte *) buf);
    free(buf);
    return out;
}
