using Xunit;

namespace Wimap.Tests;

public class ReleaseTests
{
    private const string Release = """
        {"tag_name":"v1.0.4","draft":false,"prerelease":false,"assets":[
          {"name":"Wimap.exe","state":"uploaded","size":10},
          {"name":"WimapSetup-1.0.4.exe","state":"uploaded","size":20}
        ]}
        """;

    [Fact]
    public void Complete_stable_release_is_accepted() =>
        Assert.Equal("1.0.4", Updates.ReadRelease(Release));

    [Theory]
    [InlineData("v1.0.4", "v1.0.4-beta")]
    [InlineData("v1.0.4", "v1.0.5")]
    [InlineData("false", "true")]
    [InlineData("uploaded", "starter")]
    [InlineData("Wimap.exe", "other.exe")]
    [InlineData("20", "0")]
    public void Rejects_unfinished_or_unexpected_releases(string from, string to) =>
        Assert.Throws<InvalidDataException>(() => Updates.ReadRelease(Release.Replace(from, to)));

    [Theory]
    [InlineData(1, "{}")]
    [InlineData(0, "broken")]
    [InlineData(0, "{}")]
    [InlineData(0, null)]
    public void Failed_winget_export_preserves_previous_file(int code, string? content)
    {
        using var dir = new TempDir();
        var dest = dir.File("previous.json", 12);
        var tmp = Path.Combine(dir.Path, "new.json");
        if (content != null) File.WriteAllText(tmp, content);
        Assert.NotNull(MainForm.CommitWingetExport(code, tmp, dest));
        Assert.Equal(12, new FileInfo(dest).Length);
    }

    [Fact]
    public void Valid_winget_export_replaces_previous_file()
    {
        using var dir = new TempDir();
        var dest = dir.File("previous.json", 12);
        var tmp = Path.Combine(dir.Path, "new.json");
        const string content = """{"Sources":[{"Packages":[{"PackageIdentifier":"Example.App"}]}]}""";
        File.WriteAllText(tmp, content);
        Assert.Null(MainForm.CommitWingetExport(0, tmp, dest));
        Assert.Equal(content, File.ReadAllText(dest));
    }
}
