using System.Text.Json;
using Microsoft.Data.Sqlite;
using ZeroTrace.Core.Models;

namespace ZeroTrace.Core.Storage;

public sealed class ManifestStore
{
    private static readonly JsonSerializerOptions JsonOpts = new() { WriteIndented = true };
    private readonly string _dbPath;
    private readonly string _manifestsDir;

    public ManifestStore(string? dataRoot = null)
    {
        var root = dataRoot ?? Path.Combine(
            Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),
            "ZeroTrace");
        Directory.CreateDirectory(root);
        _manifestsDir = Path.Combine(root, "manifests");
        Directory.CreateDirectory(_manifestsDir);
        _dbPath = Path.Combine(root, "zerotrace.db");
        InitializeSchema();
    }

    private SqliteConnection OpenConnection()
    {
        var conn = new SqliteConnection($"Data Source={_dbPath};Pooling=False");
        conn.Open();
        return conn;
    }

    private void InitializeSchema()
    {
        using var conn = OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            CREATE TABLE IF NOT EXISTS install_manifests (
                manifest_id TEXT PRIMARY KEY,
                app_name TEXT NOT NULL,
                publisher TEXT,
                installer_path TEXT,
                recorded_at_utc TEXT NOT NULL,
                json_payload TEXT NOT NULL
            );
            CREATE INDEX IF NOT EXISTS idx_manifests_app_name ON install_manifests(app_name);
            """;
        cmd.ExecuteNonQuery();
    }

    public void SaveManifest(UninstallManifest manifest)
    {
        var json = JsonSerializer.Serialize(manifest, JsonOpts);
        File.WriteAllText(Path.Combine(_manifestsDir, $"{manifest.ManifestId}.json"), json);

        using var conn = OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            INSERT OR REPLACE INTO install_manifests
            (manifest_id, app_name, publisher, installer_path, recorded_at_utc, json_payload)
            VALUES ($id, $name, $pub, $path, $ts, $json);
            """;
        cmd.Parameters.AddWithValue("$id", manifest.ManifestId);
        cmd.Parameters.AddWithValue("$name", manifest.AppName);
        cmd.Parameters.AddWithValue("$pub", (object?)manifest.Publisher ?? DBNull.Value);
        cmd.Parameters.AddWithValue("$path", (object?)manifest.InstallerPath ?? DBNull.Value);
        cmd.Parameters.AddWithValue("$ts", manifest.RecordedAtUtc.ToString("O"));
        cmd.Parameters.AddWithValue("$json", json);
        cmd.ExecuteNonQuery();
    }

    public UninstallManifest? FindByAppName(string appName)
    {
        using var conn = OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = """
            SELECT json_payload FROM install_manifests
            WHERE lower(app_name) = lower($name)
            ORDER BY recorded_at_utc DESC
            LIMIT 1;
            """;
        cmd.Parameters.AddWithValue("$name", appName);
        var payload = cmd.ExecuteScalar() as string;
        return payload is null ? null : JsonSerializer.Deserialize<UninstallManifest>(payload);
    }

    public IReadOnlyList<UninstallManifest> ListAll()
    {
        var results = new List<UninstallManifest>();
        using var conn = OpenConnection();
        using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT json_payload FROM install_manifests ORDER BY recorded_at_utc DESC;";
        using var reader = cmd.ExecuteReader();
        while (reader.Read())
        {
            var m = JsonSerializer.Deserialize<UninstallManifest>(reader.GetString(0));
            if (m is not null) results.Add(m);
        }
        return results;
    }
}
