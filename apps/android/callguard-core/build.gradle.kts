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
    // A local AAR cannot be embedded in a library AAR. The two installable apps supply it.
    compileOnly(files("../callguard/libs/sherpa-onnx-2.0.4.aar"))
    testImplementation(libs.junit)
    testImplementation(libs.kotlin.test)
    testImplementation(libs.org.json)
}
