using System.Diagnostics;
using Microsoft.VisualStudio.TestTools.UnitTesting;

namespace QuietSquare.MSTest;

[TestClass]
public sealed class ChessRulesTests
{
    [TestMethod]
    public void NewGameHasTheStandardPositionAndTwentyLegalMoves()
    {
        AssertProbe("initial", "20|rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
    }

    [TestMethod]
    public void IllegalMoveIsRejected()
    {
        AssertProbe("illegal", "rejected");
    }

    [TestMethod]
    public void FoolMateEndsTheGameWithBlackAsWinner()
    {
        AssertProbe("checkmate", "checkmate|b|0");
    }

    [TestMethod]
    public void CastlingMovesBothPiecesAndConsumesTheRight()
    {
        AssertProbe("castling", "O-O|rw|kw|false");
    }

    [TestMethod]
    public void EnPassantCapturesThePawnBehindTheDestination()
    {
        AssertProbe("en-passant", "true|pw|false");
    }

    [TestMethod]
    public void PromotionHonorsTheChosenUnderpromotion()
    {
        AssertProbe("promotion", "n|w|a8=N");
    }

    [TestMethod]
    public void StalemateIsDetectedAsADraw()
    {
        AssertProbe("stalemate", "stalemate|0|true");
    }

    [TestMethod]
    public void ThirdOccurrenceOfPositionIsADraw()
    {
        AssertProbe("repetition", "repetition|true");
    }

    [TestMethod]
    public void DeadPositionAndFiftyMoveRuleAreDetected()
    {
        AssertProbe("draw-rules", "insufficient-material|fifty-move");
    }

    [TestMethod]
    public void ViewModelSelectsMovesSupportsUndoAndFlipsBoard()
    {
        AssertProbe("viewmodel", "64|a8|1|b|0|w|h1");
    }

    private static void AssertProbe(string name, string expected)
    {
        var probe = Path.Combine(AppContext.BaseDirectory, "scripts", "mstest-probe.js");
        var start = new ProcessStartInfo("node")
        {
            UseShellExecute = false,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            CreateNoWindow = true,
            WorkingDirectory = AppContext.BaseDirectory
        };
        start.ArgumentList.Add(probe);
        start.ArgumentList.Add(name);

        using var process = Process.Start(start)
            ?? throw new InvalidOperationException("Could not start Node.js to test the chess rules engine.");
        var output = process.StandardOutput.ReadToEnd();
        var error = process.StandardError.ReadToEnd();
        process.WaitForExit();

        Assert.AreEqual(0, process.ExitCode, $"Chess engine probe failed: {error}");
        Assert.AreEqual(expected, output);
    }
}
