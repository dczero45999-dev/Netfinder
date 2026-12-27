package com.netfinder.app.data

import android.annotation.SuppressLint
import android.content.Context
import android.location.Location
import com.google.android.gms.location.FusedLocationProviderClient
import com.google.android.gms.location.LocationServices
import com.google.android.gms.location.Priority
import kotlinx.coroutines.tasks.await
import java.util.Locale

class LocationHelper(context: Context) {

    private val fusedLocationClient: FusedLocationProviderClient =
        LocationServices.getFusedLocationProviderClient(context)

    /**
     * Obtains the user's current GPS location via FusedLocationProviderClient
     */
    @SuppressLint("MissingPermission")
    async fun getCurrentLocation(): Location? {
        return try {
            val lastLocation = fusedLocationClient.lastLocation.await()
            if (lastLocation != null) {
                lastLocation
            } else {
                // Fetch fresh high accuracy fix
                fusedLocationClient.getCurrentLocation(
                    Priority.PRIORITY_HIGH_ACCURACY,
                    null
                ).await()
            }
        } catch (e: Exception) {
            null
        }
    }

    /**
     * Requirement 2: Group locations into an areaKey (rounded to 2 decimals)
     * e.g., (12.9348, 77.6212) -> "12.93_77.62"
     */
    fun createAreaKey(latitude: Double, longitude: Double): String {
        val latRounded = String.format(Locale.US, "%.2f", latitude)
        val lngRounded = String.format(Locale.US, "%.2f", longitude)
        return "${latRounded}_${lngRounded}"
    }
}
