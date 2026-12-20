package com.smartkrishi.app.ui.employee

import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.smartkrishi.app.data.repository.SmartKrishiRepository
import com.smartkrishi.app.ui.components.BentoCard
import com.smartkrishi.app.ui.theme.MutedText
import com.smartkrishi.app.ui.theme.SlateGreen

@Composable
fun EmployeeOpsScreen(repo: SmartKrishiRepository, onSignOut: () -> Unit) {
    Column(Modifier.fillMaxSize().padding(20.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text("Employee portal", style = MaterialTheme.typography.headlineSmall, color = SlateGreen)
            TextButton(onClick = onSignOut) { Text("Log out") }
        }
        BentoCard {
            Text("Live assigned work is not available in the mobile app yet.", style = MaterialTheme.typography.titleMedium, color = SlateGreen)
            Spacer(Modifier.height(8.dp))
            Text("No local example requests or unsaved actions are shown.", color = MutedText)
        }
    }
}
