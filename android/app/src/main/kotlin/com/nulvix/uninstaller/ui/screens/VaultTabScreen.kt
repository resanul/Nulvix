package com.nulvix.uninstaller.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.OpenInNew
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.DeleteOutline
import androidx.compose.material.icons.rounded.InstallMobile
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.nulvix.uninstaller.R
import com.nulvix.uninstaller.core.model.ApkVaultEntry
import com.nulvix.uninstaller.core.model.AppQueryEngine
import com.nulvix.uninstaller.core.vault.ApkVaultManager
import com.nulvix.uninstaller.ui.NulvixUiState
import com.nulvix.uninstaller.ui.components.EmptyStateCard
import com.nulvix.uninstaller.ui.components.StatusPill
import com.nulvix.uninstaller.ui.components.formatDateOrFallback
import com.nulvix.uninstaller.ui.theme.NulvixBg
import com.nulvix.uninstaller.ui.theme.NulvixBorder
import com.nulvix.uninstaller.ui.theme.NulvixCyan
import com.nulvix.uninstaller.ui.theme.NulvixCyanBright
import com.nulvix.uninstaller.ui.theme.NulvixCyanContainer
import com.nulvix.uninstaller.ui.theme.NulvixEmeraldBright
import com.nulvix.uninstaller.ui.theme.NulvixEmeraldContainer
import com.nulvix.uninstaller.ui.theme.NulvixOnCyan
import com.nulvix.uninstaller.ui.theme.NulvixRoseBright
import com.nulvix.uninstaller.ui.theme.NulvixRoseContainer
import com.nulvix.uninstaller.ui.theme.NulvixSurface
import com.nulvix.uninstaller.ui.theme.NulvixTextMuted
import com.nulvix.uninstaller.ui.theme.NulvixTextPrimary
import com.nulvix.uninstaller.ui.theme.NulvixTextSecondary
import java.util.Locale

@Composable
fun VaultTabScreen(
    state: NulvixUiState,
    onSearchChange: (String) -> Unit,
    onCopySha256: (String, String) -> Unit,
    onVerifyVirusTotal: (String) -> Unit,
    onShareApk: (ApkVaultEntry) -> Unit,
    onReinstall: (ApkVaultEntry) -> Unit,
    onRequestDelete: (ApkVaultEntry) -> Unit,
    onGoToAppsTab: () -> Unit
) {
    val totalVaultBytes = remember(state.vaultEntries) {
        ApkVaultManager.totalVaultBytes(state.vaultEntries)
    }

    val filteredEntries = remember(state.vaultEntries, state.vaultSearchQuery) {
        val q = state.vaultSearchQuery.trim().lowercase(Locale.ROOT)
        if (q.isEmpty()) {
            state.vaultEntries
        } else {
            state.vaultEntries.filter { entry ->
                entry.packageName.lowercase(Locale.ROOT).contains(q) ||
                    entry.versionName.lowercase(Locale.ROOT).contains(q) ||
                    entry.sha256.lowercase(Locale.ROOT).contains(q)
            }
        }
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
        contentPadding = PaddingValues(top = 10.dp, bottom = 18.dp)
    ) {
        item(key = "vault_header") {
            Card(
                colors = CardDefaults.cardColors(containerColor = NulvixSurface),
                border = BorderStroke(1.dp, NulvixCyan.copy(alpha = 0.4f)),
                shape = RoundedCornerShape(14.dp)
            ) {
                Column(
                    modifier = Modifier.padding(14.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text(
                            text = stringResource(R.string.vault_title),
                            style = MaterialTheme.typography.titleMedium,
                            color = NulvixTextPrimary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                            modifier = Modifier
                                .weight(1f)
                                .padding(end = 8.dp)
                        )
                        StatusPill(
                            text = "${state.vaultEntries.size} APK(s) • ${AppQueryEngine.formatBytes(totalVaultBytes)}",
                            fg = NulvixCyanBright,
                            bg = NulvixCyanContainer
                        )
                    }
                    Text(
                        text = "Local base.apk rollback archive with SHA-256 verification, VirusTotal lookup, and FileProvider sharing. Zero ads or telemetry.",
                        style = MaterialTheme.typography.bodySmall,
                        color = NulvixTextMuted
                    )
                    Text(
                        text = "Nulvix Mobile v0.1.0-alpha.1 • Author: Mir Resanul Karim",
                        style = MaterialTheme.typography.labelSmall,
                        color = NulvixCyanBright
                    )
                }
            }
        }

        if (state.vaultEntries.isNotEmpty()) {
            item(key = "vault_search") {
                OutlinedTextField(
                    value = state.vaultSearchQuery,
                    onValueChange = onSearchChange,
                    singleLine = true,
                    leadingIcon = {
                        Icon(Icons.Rounded.Search, contentDescription = null, tint = NulvixTextMuted)
                    },
                    trailingIcon = {
                        if (state.vaultSearchQuery.isNotEmpty()) {
                            IconButton(
                                onClick = { onSearchChange("") },
                                modifier = Modifier.size(48.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.Close,
                                    contentDescription = stringResource(R.string.action_clear),
                                    tint = NulvixTextMuted
                                )
                            }
                        }
                    },
                    placeholder = {
                        Text(
                            text = stringResource(R.string.vault_search_hint),
                            style = MaterialTheme.typography.bodyMedium,
                            color = NulvixTextMuted
                        )
                    },
                    shape = RoundedCornerShape(12.dp),
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = NulvixCyan,
                        unfocusedBorderColor = NulvixBorder,
                        focusedContainerColor = NulvixSurface,
                        unfocusedContainerColor = NulvixSurface,
                        focusedTextColor = NulvixTextPrimary,
                        unfocusedTextColor = NulvixTextPrimary
                    ),
                    modifier = Modifier.fillMaxWidth()
                )
            }
        }

        if (state.vaultEntries.isEmpty()) {
            item(key = "vault_empty") {
                EmptyStateCard(
                    icon = Icons.Rounded.Shield,
                    title = stringResource(R.string.vault_empty_title),
                    body = stringResource(R.string.vault_empty_body),
                    actionLabel = "Browse Apps",
                    onAction = onGoToAppsTab
                )
            }
        } else if (filteredEntries.isEmpty()) {
            item(key = "vault_no_matches") {
                EmptyStateCard(
                    icon = Icons.Rounded.Search,
                    title = "No Archived APKs Match",
                    body = "Try clearing your Vault search query."
                )
            }
        } else {
            items(filteredEntries, key = { it.id }) { entry ->
                VaultEntryCard(
                    entry = entry,
                    onCopySha = { onCopySha256("Vault APK SHA-256", entry.sha256) },
                    onVerifyVirusTotal = { onVerifyVirusTotal(entry.sha256) },
                    onShareApk = { onShareApk(entry) },
                    onReinstall = { onReinstall(entry) },
                    onDelete = { onRequestDelete(entry) }
                )
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun VaultEntryCard(
    entry: ApkVaultEntry,
    onCopySha: () -> Unit,
    onVerifyVirusTotal: () -> Unit,
    onShareApk: () -> Unit,
    onReinstall: () -> Unit,
    onDelete: () -> Unit
) {
    Card(
        colors = CardDefaults.cardColors(containerColor = NulvixSurface),
        border = BorderStroke(1.dp, NulvixBorder),
        shape = RoundedCornerShape(14.dp),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier.padding(12.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(
                    modifier = Modifier
                        .weight(1f)
                        .padding(end = 8.dp)
                ) {
                    Text(
                        text = entry.packageName,
                        style = MaterialTheme.typography.titleSmall,
                        color = NulvixTextPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                    Text(
                        text = "v${entry.versionName} • ${AppQueryEngine.formatBytes(entry.sizeBytes)} • ${formatDateOrFallback(entry.backedUpAtMs, "Archived")}",
                        style = MaterialTheme.typography.bodySmall,
                        color = NulvixTextMuted,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
                StatusPill(
                    text = "SHA-256 Verified",
                    fg = NulvixEmeraldBright,
                    bg = NulvixEmeraldContainer
                )
            }

            Surface(
                color = NulvixBg,
                border = BorderStroke(1.dp, NulvixBorder),
                shape = RoundedCornerShape(10.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier.padding(start = 10.dp, end = 4.dp, top = 4.dp, bottom = 4.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "SHA-256: ${entry.sha256}",
                        fontFamily = FontFamily.Monospace,
                        fontSize = 10.sp,
                        color = NulvixCyanBright,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f)
                    )
                    IconButton(
                        onClick = onCopySha,
                        modifier = Modifier.size(48.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.ContentCopy,
                            contentDescription = stringResource(R.string.vault_copy_sha),
                            tint = NulvixCyanBright,
                            modifier = Modifier.size(18.dp)
                        )
                    }
                }
            }

            FlowRow(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Button(
                    onClick = onReinstall,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = NulvixCyan,
                        contentColor = NulvixOnCyan
                    ),
                    contentPadding = PaddingValues(horizontal = 14.dp, vertical = 8.dp),
                    modifier = Modifier.heightIn(min = 48.dp)
                ) {
                    Icon(Icons.Rounded.InstallMobile, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(stringResource(R.string.vault_reinstall), fontWeight = FontWeight.Bold)
                }

                OutlinedButton(
                    onClick = onShareApk,
                    border = BorderStroke(1.dp, NulvixBorder),
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                    modifier = Modifier.heightIn(min = 48.dp)
                ) {
                    Icon(Icons.Rounded.Share, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(stringResource(R.string.vault_share_apk), style = MaterialTheme.typography.labelMedium)
                }

                OutlinedButton(
                    onClick = onVerifyVirusTotal,
                    border = BorderStroke(1.dp, NulvixBorder),
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                    modifier = Modifier.heightIn(min = 48.dp)
                ) {
                    Icon(Icons.AutoMirrored.Rounded.OpenInNew, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(stringResource(R.string.vault_verify_vt), style = MaterialTheme.typography.labelMedium)
                }

                Button(
                    onClick = onDelete,
                    colors = ButtonDefaults.buttonColors(
                        containerColor = NulvixRoseContainer,
                        contentColor = NulvixRoseBright
                    ),
                    border = BorderStroke(1.dp, NulvixRoseBright.copy(alpha = 0.4f)),
                    contentPadding = PaddingValues(horizontal = 12.dp, vertical = 8.dp),
                    modifier = Modifier.heightIn(min = 48.dp)
                ) {
                    Icon(Icons.Rounded.DeleteOutline, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(stringResource(R.string.action_delete), fontWeight = FontWeight.SemiBold)
                }
            }
        }
    }
}
