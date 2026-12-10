package dev.oreslang;

import dev.oreslang.runtime.LinkedProgramRunner;
import dev.oreslang.runtime.ExecutionProfile;
import dev.oreslang.runtime.IsolatePolicy;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import static org.junit.jupiter.api.Assertions.*;

final class YoloBinaryComponentGuestTest {
    @TempDir Path temp;
    private int ordinary;
    private int mutated;
    private void execute(String source, String function, String args, int expected, boolean mutant) throws Exception {
        assertTrue(expected >= 0 && expected <= 255, "bounded process status witness");
        Path entry = temp.resolve("guest-" + (ordinary + mutated) + ".atto");
        Files.writeString(entry, source + "\npub fnc main(): int { return " + function + "(" + args + "); }\n", StandardCharsets.UTF_8);
        var stdout = new ByteArrayOutputStream();
        var stderr = new ByteArrayOutputStream();
        var actual = LinkedProgramRunner.runWithExitStatus(entry, IsolatePolicy.developer(),
                ExecutionProfile.serverJit(), stdout, stderr);
        assertNotNull(actual.build());
        assertEquals(1, actual.build().units().size());
        assertEquals(expected, actual.exitStatus(), function + "(" + args + ") " + stderr.toString(StandardCharsets.UTF_8));
        assertEquals("", stdout.toString(StandardCharsets.UTF_8));
        assertEquals("", stderr.toString(StandardCharsets.UTF_8));
        if (mutant) mutated++; else ordinary++;
    }
    private void mutate(String source, String from, String to, String fn, String args, int good, int bad) throws Exception {
        int first = source.indexOf(from);
        assertTrue(first >= 0 && first == source.lastIndexOf(from));
        assertNotEquals(good, bad);
        execute(source.replace(from, to), fn, args, bad, true);
    }
    @Test void exactBinaryCorpus() throws Exception {
        Path path = Path.of(System.getProperty("yolo.binary.source"));
        assertTrue(path.isAbsolute() && Files.isRegularFile(path) && !Files.isSymbolicLink(path));
        String source = Files.readString(path, StandardCharsets.UTF_8);
        for (int n=0;n<16;n++) {
            int a=n&1,b=(n>>1)&1,c=(n>>2)&1,d=(n>>3)&1;
            int count=a+b+c+d;
            String args=a+","+b+","+c+","+d;
            execute(source,"cell",args,count,false);
            execute(source,"selected",args,count>=3?1:0,false);
        }
        for (int a=0;a<=4;a++) for (int b=a;b<=16;b++)
            execute(source,"fused",a+","+b,a*16+b,false);
        mutate(source,"a+b+c+d","a+b+c","cell","0,0,0,1",1,0);
        mutate(source,"local*16+coarse","local*15+coarse","fused","1,1",17,16);
        mutate(source,"-3*a*b*c*d","-2*a*b*c*d","selected","1,1,1,1",1,2);
        assertEquals(107,ordinary); assertEquals(3,mutated);
        System.out.println("YOLO_JAVA_BINARY_PASS ordinary=107 mutated=3 profile=serverJit");
    }
}
