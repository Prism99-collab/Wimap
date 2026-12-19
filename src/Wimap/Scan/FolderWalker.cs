namespace Wimap.Scan;

/// <summary>
/// Walks a folder once: every file counts toward sizes, but only the first
/// <c>depth</c> levels become map nodes, and each folder keeps its largest children.
/// </summary>
public sealed class FolderWalker
{
    private static readonly EnumerationOptions Opts = new()
    {
        IgnoreInaccessible = true,
        RecurseSubdirectories = false,
        // Nothing is skipped by attribute: OneDrive files that live only in the cloud are reparse points too,
        // and their sizes count. Links to other folders are skipped below instead.
        AttributesToSkip = FileAttributes.None,
        ReturnSpecialDirectories = false,
    };

    private readonly Progress _progress;
    private readonly CancellationToken _ct;

    public int MaxFolders { get; init; } = 40;
    /// <summary>Files shown as leaves per folder (largest first). 0 shows none.</summary>
    public int MaxFiles { get; init; }
    /// <summary>Only show .exe files as leaves, and only near the top of the tree.</summary>
    public bool ExeOnly { get; init; }
    /// <summary>Stop counting after this many entries so one huge folder cannot stall the scan.</summary>
    public long Budget { get; init; } = 400_000;
    /// <summary>List the drawn levels only, without walking below them. Folder sizes are then unknown (null).</summary>
    public bool Shallow { get; init; }
    /// <summary>Folders mapped elsewhere (for example Documents inside OneDrive), skipped so nothing is counted twice.</summary>
    public IReadOnlySet<string>? Exclude { get; init; }

    public FolderWalker(Progress progress, CancellationToken ct) { _progress = progress; _ct = ct; }

    /// <summary>True for junctions and symbolic links; false for cloud placeholders, which are reparse points but hold real content.</summary>
    private static bool IsLink(DirectoryInfo d)
    {
        try { return d.LinkTarget != null; }
        catch { return true; } // unreadable reparse data: safer to skip than to loop
    }

    public Node Walk(string path, int depth, string? name = null, string kind = "folder")
    {
        long seen = 0;
        var node = WalkDir(new DirectoryInfo(path), 0, depth, ref seen);
        node.Name = name ?? node.Name;
        node.Kind = kind;
        if (seen >= Budget) node.Approx = true;
        return node;
    }

    // Only the best entries and running totals survive enumeration, even in huge folders.
    private static readonly IComparer<Node> LargestFirst = Comparer<Node>.Create((a, b) =>
        (b.Size ?? 0).CompareTo(a.Size ?? 0));
    private static readonly IComparer<Node> Alphabetical = Comparer<Node>.Create((a, b) =>
        StringComparer.OrdinalIgnoreCase.Compare(a.Name, b.Name));

    private sealed class TopEntries(int limit, IComparer<Node> order)
    {
        private readonly List<Node> _items = new();
        private int _rest;
        private long _bytes;

        public void Add(Node entry)
        {
            // Insert after equal entries to keep the original file order on size ties.
            int lo = 0, hi = _items.Count;
            while (lo < hi)
            {
                int mid = (lo + hi) / 2;
                if (order.Compare(_items[mid], entry) <= 0) lo = mid + 1;
                else hi = mid;
            }
            if (lo < limit)
            {
                _items.Insert(lo, entry);
                if (_items.Count <= limit) return;
                entry = _items[limit];
                _items.RemoveAt(limit);
            }
            _rest++;
            _bytes += entry.Size ?? 0;
        }

        public void AppendTo(Node node, string? summary)
        {
            node.AddRange(_items);
            if (summary != null && _rest > 0)
                node.Add(new Node($"{_rest} more {summary}", "more") { Size = _bytes });
        }
    }

    private Node WalkDir(DirectoryInfo dir, int level, int depth, ref long seen)
    {
        var node = new Node(dir.Name.Length > 0 ? dir.Name : dir.FullName, "folder") { Path = dir.FullName };
        long size = 0;
        bool materialize = level < depth;
        if (!materialize && Shallow) return node;
        var folders = materialize ? new TopEntries(MaxFolders, Shallow ? Alphabetical : LargestFirst) : null;
        var files = materialize && (ExeOnly ? level <= 1 : MaxFiles > 0)
            ? new TopEntries(ExeOnly ? 12 : MaxFiles, LargestFirst) : null;

        try
        {
            foreach (var e in dir.EnumerateFileSystemInfos("*", Opts))
            {
                _ct.ThrowIfCancellationRequested();
                if (++seen > Budget) { node.Approx = true; break; }
                if (e is FileInfo f)
                {
                    long len = 0;
                    try { len = f.Length; } catch { }
                    size += len;
                    _progress.Files(1, len);
                    if (files != null && (!ExeOnly || f.Name.EndsWith(".exe", StringComparison.OrdinalIgnoreCase)))
                        files.Add(new Node(f.Name, ExeOnly ? "exe" : "file") { Path = f.FullName, Size = len });
                }
                else if (e is DirectoryInfo d)
                {
                    if (Exclude != null && Exclude.Contains(d.FullName)) continue;
                    // Junctions and symbolic links would loop back or count a folder twice.
                    if (d.Attributes.HasFlag(FileAttributes.ReparsePoint) && IsLink(d)) continue;
                    var child = WalkDir(d, level + 1, depth, ref seen);
                    size += child.Size ?? 0;
                    if (child.Approx == true) node.Approx = true;
                    folders?.Add(child);
                }
            }
        }
        catch (OperationCanceledException) { throw; }
        catch { /* access denied mid-walk: keep what we have */ }

        node.Size = Shallow ? null : size;
        if (level % 2 == 0) _progress.Path(dir.FullName);
        folders?.AppendTo(node, "folders");
        files?.AppendTo(node, ExeOnly ? null : "files");
        return node;
    }
}

/// <summary>Thread-safe progress counters, polled by the host on a timer.</summary>
public sealed class Progress
{
    private long _files, _bytes;
    private volatile string _path = "";
    public void Files(long n, long bytes) { Interlocked.Add(ref _files, n); Interlocked.Add(ref _bytes, bytes); }
    public void Path(string p) => _path = p;
    public (long files, long bytes, string path) Read() => (Interlocked.Read(ref _files), Interlocked.Read(ref _bytes), _path);
}
