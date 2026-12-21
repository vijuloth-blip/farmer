package com.smartkrishi.app.ui.farmer

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.background
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontFamily
import com.smartkrishi.app.data.remote.RetrofitClient
import com.smartkrishi.app.data.local.SecurePrefs
import kotlinx.coroutines.CancellationException
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.*
import androidx.compose.runtime.*
import kotlinx.coroutines.launch
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.smartkrishi.app.data.repository.SmartKrishiRepository
import com.smartkrishi.app.ui.components.*
import com.smartkrishi.app.ui.theme.*
import com.smartkrishi.app.util.Formatters

@Composable
fun FarmerHomeScreen(onSignOut: () -> Unit) {
    val context = LocalContext.current.applicationContext
    var refresh by remember { mutableIntStateOf(0) }
    var loading by remember { mutableStateOf(true) }
    var rows by remember { mutableStateOf<List<Map<*, *>>?>(null) }
    LaunchedEffect(refresh) {
        loading = true
        rows = null
        try {
            val response = RetrofitClient.create(SecurePrefs(context)) {}.getFarmerRequirements()
            if (response.code() == 401 || response.code() == 403) {
                onSignOut()
            } else if (response.isSuccessful && response.body()?.success == true) {
                rows = (response.body()?.data?.get("items") as? List<*>)?.filterIsInstance<Map<*, *>>()
            }
        } catch (e: CancellationException) {
            throw e
        } catch (_: Exception) {
            rows = null
        } finally { loading = false }
    }
    LazyColumn(Modifier.fillMaxSize().padding(horizontal = 16.dp),
        contentPadding = PaddingValues(vertical = 18.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
        item {
            BentoCard(darkHero = true) {
                Text("SMART KRISHI   /   FARMER", color = AmberSoft, fontSize = 12.sp)
                Spacer(Modifier.height(12.dp))
                Text("Farm overview", color = CrispWhite, fontSize = 27.sp, fontFamily = FontFamily.Serif)
                Spacer(Modifier.height(16.dp))
                Box(Modifier.width(48.dp).height(3.dp).background(GoldAccent))
                Spacer(Modifier.height(12.dp))
                Text("My requests", color = EmeraldSoft)
                Text(if (loading) "Loading…" else rows?.size?.toString() ?: "Unavailable",
                    color = CrispWhite, fontSize = 28.sp, fontWeight = FontWeight.Bold)
            }
        }
        item {
            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween) {
                Text("Request activity", color = SlateGreen, fontWeight = FontWeight.Bold)
                TextButton(enabled = !loading, onClick = { refresh++ }) { Text("Refresh") }
            }
            if (loading) LinearProgressIndicator(Modifier.fillMaxWidth())
            else if (rows == null) Text("Unable to load your requests. Check your connection and refresh.")
            else if (rows.isNullOrEmpty()) Text("No requests submitted yet.", color = MutedText)
        }
        items(rows.orEmpty()) { row ->
            BentoCard {
                Text(row["title"]?.toString() ?: "Request", fontWeight = FontWeight.Bold)
                Text(listOfNotNull(row["reqCode"], row["status"]).joinToString(" · "), color = EmeraldInk)
            }
        }
        item { OutlinedButton(onClick = onSignOut) { Text("Log out") } }
    }
}

@Composable
fun FarmerCropsScreen(repo: SmartKrishiRepository) {
    LazyColumn(Modifier.fillMaxSize().padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        item {
            Text("My Crops & Plots", fontSize = 22.sp, fontWeight = FontWeight.Bold, color = SlateGreen)
            Text("Farm records saved to your account appear here.", fontSize = 12.sp, color = MutedText)
        }
        if (repo.plots.isEmpty()) item { Text("No live crop records are available yet.", color = MutedText) }
        items(repo.plots) { p ->
            BentoCard {
                Text("${p.name}: ${p.crop} (${p.acres} Ac)", fontWeight = FontWeight.Bold, color = SlateGreen)
                Text("Stage: ${p.stage} (${p.progressPct}%) • pH ${p.soilPh} • Moisture ${p.moisturePct}%", fontSize = 12.sp, color = MutedText)
                Spacer(Modifier.height(6.dp))
                StatusBadge(if (p.locked) "ARCHIVED • LOCKED" else p.health)
            }
        }
    }
}

@Composable
fun FarmerExpensesScreen(repo: SmartKrishiRepository) {
    LazyColumn(Modifier.fillMaxSize().padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        item {
            Text("Multi-Year ₹ Ledger", fontSize = 22.sp, fontWeight = FontWeight.Bold, color = SlateGreen)
            Text("Expenses and revenue saved to your account appear here.", fontSize = 12.sp, color = MutedText)
        }
        if (repo.transactions.isEmpty()) item { Text("No live financial records are available yet.", color = MutedText) }
        items(repo.transactions) { t ->
            BentoCard {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(t.description, fontWeight = FontWeight.Bold, color = SlateGreen)
                        Text("${t.date} • ${t.plot} • ${t.category}", fontSize = 11.sp, color = MutedText)
                    }
                    Text(
                        (if (t.type == "REVENUE") "+" else "-") + Formatters.formatInr(t.amountInr),
                        fontWeight = FontWeight.Black,
                        color = if (t.type == "REVENUE") FreshEmerald else AlertRed
                    )
                }
            }
        }
    }
}

@Composable
fun FarmerMarketScreen(repo: SmartKrishiRepository) {
    val rates by repo.mandiRates.collectAsState(initial = emptyList())
    val scope = rememberCoroutineScope()
    var refreshing by remember { mutableStateOf(true) }
    var refreshFailed by remember { mutableStateOf(false) }
    LaunchedEffect(repo) {
        refreshing = true
        refreshFailed = !repo.refreshMandiRates()
        refreshing = false
    }
    LazyColumn(Modifier.fillMaxSize().padding(14.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        item {
            Text("APMC & e-NAM Mandi Rates", fontSize = 22.sp, fontWeight = FontWeight.Bold, color = SlateGreen)
            Text("Verified market prices will appear here when published by an authorized source.", fontSize = 12.sp, color = MutedText)
        }
        item {
            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                if (refreshing) LinearProgressIndicator(Modifier.weight(1f).padding(end = 12.dp))
                else if (refreshFailed) Text("Showing saved rates. Refresh when connected.", color = MutedText)
                TextButton(enabled = !refreshing, onClick = {
                    scope.launch {
                        refreshing = true
                        refreshFailed = !repo.refreshMandiRates()
                        refreshing = false
                    }
                }) { Text("Refresh") }
            }
        }
        if (rates.isEmpty() && !refreshing) item { Text("No verified market rates are available.", color = MutedText) }
        items(rates) { m ->
            BentoCard {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
                    Column {
                        Text("${m.commodity} (${m.variety})", fontWeight = FontWeight.Bold, color = SlateGreen)
                        Text("${m.yard} • ${m.arrivalsQtl.toInt()} qtl", fontSize = 11.sp, color = MutedText)
                    }
                    Column(horizontalAlignment = Alignment.End) {
                        Text("${Formatters.formatInr(m.modalInr)}/qtl", fontWeight = FontWeight.Black, color = FreshEmerald)
                        Text("Net after freight: ${Formatters.formatInr(m.modalInr - m.freightInr)}", fontSize = 10.sp, color = MutedText)
                    }
                }
            }
        }
    }
}

@Composable
fun FarmerProfileScreen(onSignOut: () -> Unit) {
    LazyColumn(Modifier.fillMaxSize().padding(14.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        item {
            BentoCard(darkHero = true) {
                Text("Farmer account", color = CrispWhite, fontSize = 22.sp)
                Text("Signed in to Smart Krishi", color = AmberSoft)
            }
        }
        item { OutlinedButton(onClick = onSignOut) { Text("Log out") } }
    }
}
