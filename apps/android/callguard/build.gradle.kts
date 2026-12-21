// SafePause cho Android, bản tải từ trang web dự án (spec 062): tự nghe cuộc gọi ngay trên máy bằng dịch vụ trợ năng +
// nhận dạng tiếng Việt Vosk, hiện từ khóa nghi vấn và báo người thân theo mức can thiệp. KHÔNG phát hành trên Google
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
        // Máy thật (arm) + máy ảo (x86_64); bỏ x86 32-bit cho APK nhẹ hơn.
        ndk { abiFilters += listOf("arm64-v8a", "armeabi-v7a", "x86_64") }
    }

    // Mô hình tiếng Việt (~51 MB) không nằm trong git: `bash scripts/build-safepause-apk.sh` tự tải, kiểm SHA-256 và giải nén vào đây.
    sourceSets.getByName("main").assets.directories.add(layout.projectDirectory.dir("model").asFile.absolutePath)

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
        release {
            // ponytail: không bật R8 vì JNA của Vosk dùng phản chiếu; thêm luật keep nếu cần APK nhỏ hơn.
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
        // Vosk đọc mô hình từ tệp đã giải nén ra bộ nhớ riêng của app; không nén lại trong APK cho nhanh lần đầu.
        jniLibs.useLegacyPackaging = false
    }
}

dependencies {
    implementation(project(":rules"))
    implementation(platform(libs.androidx.compose.bom))
    implementation(libs.androidx.activity.compose)
    implementation(libs.androidx.compose.material3)
    implementation(libs.androidx.security.crypto)
    implementation(libs.vosk.android)
    implementation("${libs.jna.get().module}:${libs.versions.jna.get()}@aar")

    testImplementation(libs.junit)
    testImplementation(libs.kotlin.test)
    testImplementation(libs.org.json) // android.jar chỉ có bản stub của org.json
}
