plugins {
    id("com.android.library")
}

android {
    namespace = "vn.safepause.guard.core"
    compileSdk = 36
    defaultConfig { minSdk = 29 }
    buildFeatures { buildConfig = true } // BuildConfig.DEBUG: log bản chép chỉ ở bản debug
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation(project(":rules"))
    // sherpa-onnx (Apache-2.0) chỉ phát hành AAR Android trên GitHub, không có trên Maven:
    // `bash scripts/build-safepause-apk.sh --model-only` tải về callguard/libs và kiểm SHA-256.
    api(files("../callguard/libs/sherpa-onnx-2.0.4.aar"))
    testImplementation(libs.junit)
    testImplementation(libs.kotlin.test)
    testImplementation(libs.org.json)
}
