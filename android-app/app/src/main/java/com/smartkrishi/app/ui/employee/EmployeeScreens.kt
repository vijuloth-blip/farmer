package com.smartkrishi.app.ui.employee

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.work.Constraints
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import com.smartkrishi.app.data.repository.SmartKrishiRepository
import com.smartkrishi.app.ui.components.BentoCard
import com.smartkrishi.app.ui.theme.MutedText
import com.smartkrishi.app.ui.theme.SlateGreen
import com.smartkrishi.app.worker.OfflineSyncWorker
import kotlinx.coroutines.launch

@Composable
fun EmployeeOpsScreen(repo: SmartKrishiRepository, onSignOut: () -> Unit) {
    val context = LocalContext.current.applicationContext
    val scope = rememberCoroutineScope()
    val pending by repo.pendingInspections.collectAsState(initial = emptyList())
    var farmerId by remember { mutableStateOf("") }
    var farmerName by remember { mutableStateOf("") }
    var auditType by remember { mutableStateOf("CROP_HEALTH") }
    var gps by remember { mutableStateOf("") }
    var severity by remember { mutableStateOf("0") }
    var estimatedLoss by remember { mutableStateOf("0") }
    var notes by remember { mutableStateOf("") }
    var status by remember { mutableStateOf<String?>(null) }
    var saving by remember { mutableStateOf(false) }

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(20.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)) {
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text("Employee portal", style = MaterialTheme.typography.headlineSmall, color = SlateGreen)
            TextButton(onClick = onSignOut) { Text("Log out") }
        }
        BentoCard {
            Text("Field inspections", style = MaterialTheme.typography.titleMedium, color = SlateGreen)
            Spacer(Modifier.height(6.dp))
            Text("Save an inspection on this device. WorkManager uploads it when the network is available.", color = MutedText)
            OutlinedTextField(farmerId, { farmerId = it.filter(Char::isDigit).take(18) }, Modifier.fillMaxWidth(),
                singleLine = true, label = { Text("Farmer profile ID") })
            OutlinedTextField(farmerName, { farmerName = it.take(100) }, Modifier.fillMaxWidth(),
                singleLine = true, label = { Text("Farmer name") })
            OutlinedTextField(auditType, { auditType = it.take(100) }, Modifier.fillMaxWidth(),
                singleLine = true, label = { Text("Inspection type") })
            OutlinedTextField(gps, { gps = it.take(48) }, Modifier.fillMaxWidth(),
                singleLine = true, label = { Text("GPS latitude,longitude (optional)") })
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(severity, { severity = it.filter(Char::isDigit).take(2) }, Modifier.weight(1f),
                    singleLine = true, label = { Text("Severity 0–10") })
                OutlinedTextField(estimatedLoss, { estimatedLoss = it.filter { c -> c.isDigit() || c == '.' }.take(12) }, Modifier.weight(1f),
                    singleLine = true, label = { Text("Estimated loss ₹") })
            }
            OutlinedTextField(notes, { notes = it.take(1000) }, Modifier.fillMaxWidth(),
                minLines = 2, label = { Text("Inspection notes") })
            status?.let { Text(it, color = SlateGreen) }
            Button(enabled = !saving && farmerId.isNotBlank() && farmerName.isNotBlank() && auditType.isNotBlank() && notes.isNotBlank(),
                onClick = {
                    val id = farmerId.toLongOrNull()
                    val score = severity.toIntOrNull()
                    val loss = estimatedLoss.toDoubleOrNull()
                    if (id == null || score == null || score !in 0..10 || loss == null) {
                        status = "Enter a valid farmer ID, severity from 0 to 10, and loss amount."
                    } else {
                        saving = true
                        scope.launch {
                            try {
                                repo.queueInspection(id, farmerName.trim(), auditType.trim(), gps.trim(), score, loss, notes.trim())
                                val constraints = Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()
                                val work = OneTimeWorkRequestBuilder<OfflineSyncWorker>().setConstraints(constraints).build()
                                WorkManager.getInstance(context).enqueueUniqueWork("smart-krishi-inspection-sync",
                                    ExistingWorkPolicy.APPEND_OR_REPLACE, work)
                                status = "Saved on this device. It will sync when connected."
                                farmerId = ""; farmerName = ""; notes = ""; gps = ""
                            } catch (_: Exception) {
                                status = "Could not save this inspection. Try again."
                            } finally { saving = false }
                        }
                    }
                }) { Text(if (saving) "Saving…" else "Save inspection") }
        }
        BentoCard {
            Text("Pending offline inspections · ${pending.size}", style = MaterialTheme.typography.titleMedium, color = SlateGreen)
            Spacer(Modifier.height(8.dp))
            if (pending.isEmpty()) Text("No inspections are waiting to sync.", color = MutedText)
            else pending.take(50).forEach { item ->
                Text("${item.farmerName} · ${item.auditType}", style = MaterialTheme.typography.titleSmall)
                Text("Saved ${java.text.DateFormat.getDateTimeInstance().format(java.util.Date(item.createdAt))}", color = MutedText)
                Spacer(Modifier.height(4.dp))
            }
        }
    }
}
