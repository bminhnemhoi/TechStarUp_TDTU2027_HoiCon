plugins {
    id("com.android.library")
}

android {
    namespace = "vn.safepause.guard.core"
    compileSdk = 36
    defaultConfig { minSdk = 29 }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}

dependencies {
    implementation(project(":rules"))
    api(libs.vosk.android)
    implementation("${libs.jna.get().module}:${libs.versions.jna.get()}@aar")
    testImplementation(libs.junit)
    testImplementation(libs.kotlin.test)
    testImplementation(libs.org.json)
}
