package com.smartkrishi.app.ui.components

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.smartkrishi.app.ui.theme.*

@Composable
fun BentoCard(
    modifier: Modifier = Modifier,
    darkHero: Boolean = false,
    content: @Composable ColumnScope.() -> Unit
) {
    val bg = if (darkHero) SlateGreen else CrispWhite
    val border = if (darkHero) SlateGreen else SoftBorder
    Column(
        modifier = modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(bg)
            .border(1.dp, border, RoundedCornerShape(16.dp))
            .padding(14.dp),
        content = content
    )
}

@Composable
fun KpiTile(
    label: String,
    value: String,
    badge: String,
    darkHero: Boolean = false,
    modifier: Modifier = Modifier
) {
    BentoCard(modifier = modifier, darkHero = darkHero) {
        Text(label, fontSize = 11.sp, fontWeight = FontWeight.Bold, color = if (darkHero) Color(0xFFBDDBCF) else MutedText)
        Spacer(Modifier.height(4.dp))
        Text(value, fontSize = 20.sp, fontWeight = FontWeight.Black, color = if (darkHero) CrispWhite else SlateGreen)
        Spacer(Modifier.height(6.dp))
        StatusBadge(badge, darkHero)
    }
}

@Composable
fun StatusBadge(text: String, onDark: Boolean = false) {
    val bg = when {
        onDark -> Color(0x3310B981)
        text.contains("CRITICAL", true) || text.contains("LOCK", true) || text.contains("OFF", true) -> AlertRedSoft
        text.contains("PENDING", true) || text.contains("HIGH", true) || text.contains("DEMO", true) || text.contains("IRRIGATE", true) -> AmberSoft
        text.contains("REVIEW", true) || text.contains("SCHEDULE", true) || text.contains("BETA", true) -> InfoBlueSoft
        else -> EmeraldSoft
    }
    val fg = when {
        onDark -> Color(0xFFA7F3D0)
        bg == AlertRedSoft -> AlertRed
        bg == AmberSoft -> AmberInk
        bg == InfoBlueSoft -> InfoBlue
        else -> EmeraldInk
    }
    Box(
        modifier = Modifier
            .clip(RoundedCornerShape(999.dp))
            .background(bg)
            .padding(horizontal = 8.dp, vertical = 3.dp),
        contentAlignment = Alignment.Center
    ) {
        Text(text, fontSize = 10.sp, fontWeight = FontWeight.Bold, color = fg)
    }
}
