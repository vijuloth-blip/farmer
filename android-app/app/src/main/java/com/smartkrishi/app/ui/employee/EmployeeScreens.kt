package com.smartkrishi.app.ui.employee

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.smartkrishi.app.data.repository.SmartKrishiRepository
import com.smartkrishi.app.ui.components.*
import com.smartkrishi.app.ui.theme.*
import com.smartkrishi.app.util.Formatters

@Composable
fun EmployeeOpsScreen(repo: SmartKrishiRepository, onSignOut: () -> Unit) {
    var msg by remember { mutableStateOf("") }
    LazyColumn(Modifier.fillMaxSize().padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        item {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                Column {
                    Text("Employee Portal", fontSize = 22.sp, fontWeight = FontWeight.Bold, color = SlateGreen)
                    Text("Dr. S. Patil • EMP-DVG-042 • Davangere Rural & Harihar", fontSize = 11.sp, color = MutedText)
                }
                TextButton(onClick = onSignOut) { Text("Log out") }
            }
            if (msg.isNotEmpty()) StatusBadge(msg)
        }
        item {
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                KpiTile("Staff 2FA", "Active", "Mandatory", darkHero = true, modifier = Modifier.weight(1f))
                KpiTile("Open Queue", "${repo.requirements.size}", "Pre-Verify", modifier = Modifier.weight(1f))
            }
        }
        item { Text("Requests & Verification Queue", fontWeight = FontWeight.Bold, color = SlateGreen) }
        items(repo.requirements) { r ->
            BentoCard {
                Text("${r.code} • ${r.farmer}", fontWeight = FontWeight.Bold, color = SlateGreen)
                Text("${r.title} (${Formatters.formatInr(r.costInr)})", fontSize = 12.sp, color = MutedText)
                Spacer(Modifier.height(6.dp))
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    StatusBadge(r.status)
                    TextButton(onClick = { msg = "${r.code} forwarded to Admin" }) { Text("Forward") }
                }
            }
        }
        item {
            BentoCard {
                Text("Offline Field Inspection Queue (WorkManager)", fontWeight = FontWeight.Bold, color = SlateGreen)
                Text("Photos auto-compress ≤350 KB JPEG with GPS coordinates cached in Room DB.", fontSize = 11.sp, color = MutedText)
                Spacer(Modifier.height(8.dp))
                Button(onClick = { msg = "Offline sync triggered" }, modifier = Modifier.fillMaxWidth()) {
                    Text("Sync Offline Queue Now")
                }
            }
        }
    }
}
