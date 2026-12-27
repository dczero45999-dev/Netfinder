package com.netfinder.app

import android.app.Application
import com.google.firebase.FirebaseApp

class NetFinderApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        FirebaseApp.initializeApp(this)
    }
}
