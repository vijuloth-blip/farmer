package com.smartkrishi.app

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import com.smartkrishi.app.ui.navigation.SmartKrishiRoot
import com.smartkrishi.app.ui.theme.SmartKrishiTheme

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            SmartKrishiTheme {
                SmartKrishiRoot()
            }
        }
    }
}
