// SafePause cho Android, bản tải từ trang web dự án (spec 062): tự nghe cuộc gọi ngay trên máy bằng dịch vụ trợ năng +
// nhận dạng tiếng Việt sherpa-onnx, hiện từ khóa nghi vấn và báo người thân theo mức can thiệp. KHÔNG phát hành trên Google
// Play (chính sách Play cấm dịch vụ trợ năng cho việc này); :app "Lính gác" vẫn là bản Play và không phụ thuộc module này.
plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.compose)
}

android {
    namespace = "vn.safepause.guard"
    compileSdk = 36

    defaultConfig {
        applicationId = "vn.safepause.guard"
        minSdk = 29
        targetSdk = 36
        versionCode = 1
        versionName = "0.1.0"
        // Địa chỉ máy chủ mặc định; người dùng sửa được trong app (gian trưng bày đổi đường hầm mỗi lần chạy).
        val api = providers.gradleProperty("safepauseApiBaseUrl").getOrElse("http://10.0.2.2:18000")
        require(Regex("^https?://[A-Za-z0-9:/._-]+$").matches(api)) { "safepauseApiBaseUrl không hợp lệ: $api" }
        buildConfigField("String", "API_BASE_URL", "\"$api\"")
        // Bộ nhận dạng (onnxruntime + mô hình ~77 MB) nặng nên bản phát hành chỉ đóng gói arm64: gần như mọi máy Android 10+.
        // ponytail: máy 32-bit (armeabi-v7a) không cài được; thêm vào đây nếu gặp người dùng có máy như vậy (+~20 MB).
        ndk { abiFilters += listOf("arm64-v8a") }
    }

    // Mô hình tiếng Việt (model/sherpa/asr) và thư viện sherpa-onnx (libs/) không nằm trong git:
    // `bash scripts/build-safepause-apk.sh` tự tải và kiểm SHA-256. Bộ nhận dạng đọc thẳng từ assets, không chép ra ngoài.
    sourceSets.getByName("main").assets.directories.add(layout.projectDirectory.dir("model/sherpa").asFile.absolutePath)

    // Ký bằng khóa phát hành qua biến môi trường (như :app); thiếu thì dùng khóa debug của SDK để cài thử được.
    val keyFile = providers.environmentVariable("SAFEPAUSE_KEYSTORE_FILE").orNull
    val storePass = providers.environmentVariable("SAFEPAUSE_KEYSTORE_PASSWORD").orNull
    val alias = providers.environmentVariable("SAFEPAUSE_KEY_ALIAS").orNull
    val keyPass = providers.environmentVariable("SAFEPAUSE_KEY_PASSWORD").orNull
    val releaseSigning = if (keyFile != null && storePass != null && alias != null && keyPass != null) {
        signingConfigs.create("release") {
            storeFile = file(keyFile)
            storePassword = storePass
            keyAlias = alias
            keyPassword = keyPass
        }
    } else {
        null
    }

    buildTypes {
        debug {
            ndk { abiFilters += "x86_64" } // chạy được trên máy ảo
        }
        release {
            // ponytail: không bật R8 vì lớp cấu hình của sherpa-onnx được JNI đọc bằng tên trường; thêm luật keep nếu cần.
            isMinifyEnabled = false
            signingConfig = releaseSigning ?: signingConfigs.getByName("debug")
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    buildFeatures {
        compose = true
        buildConfig = true
    }

    packaging {
        jniLibs.useLegacyPackaging = false
    }
}

dependencies {
    implementation(project(":rules"))
    implementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.activity.compose)
    implementation(libs.androidx.compose.material3)
    implementation(libs.androidx.security.crypto)
    implementation(project(":callguard-core"))
    // sherpa-onnx (Apache-2.0) chỉ phát hành AAR Android trên GitHub, không có trên Maven: tệp do script dựng tải về.
    implementation(files("libs/sherpa-onnx-2.0.4.aar"))

    testImplementation(libs.junit)
    testImplementation(libs.kotlin.test)
    testImplementation(libs.org.json) // android.jar chỉ có bản stub của org.json
}
