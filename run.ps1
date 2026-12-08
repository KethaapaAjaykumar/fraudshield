$jdkHome = 'C:\Users\ajayk\AppData\Local\jdks\jdk-21.0.10'
$javaExecutable = Join-Path $jdkHome 'bin\java.exe'

if (-not (Test-Path -LiteralPath $javaExecutable)) {
    throw "JDK 21 was not found at '$jdkHome'."
}

$previousJavaHome = $env:JAVA_HOME
$previousPath = $env:Path
$exitCode = 1

Push-Location $PSScriptRoot
try {
    $env:JAVA_HOME = $jdkHome
    $env:Path = "$jdkHome\bin;$previousPath"

    & .\mvnw.cmd clean spring-boot:run
    $exitCode = $LASTEXITCODE
}
finally {
    $env:Path = $previousPath
    if ($null -eq $previousJavaHome) {
        Remove-Item Env:JAVA_HOME -ErrorAction SilentlyContinue
    }
    else {
        $env:JAVA_HOME = $previousJavaHome
    }
    Pop-Location
}

if ($exitCode -ne 0) {
    exit $exitCode
}
