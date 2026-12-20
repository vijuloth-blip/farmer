package com.smartkrishi.service;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;

class FarmerLoginQuestionTest {
    @Test void correctAnswerWorksJustOnce() {
        var questions = new FarmerLoginQuestion();
        var q = questions.issue();
        String answer = Integer.toString(q.left() + q.right());
        assertTrue(questions.consume(q.id(), answer));
        assertFalse(questions.consume(q.id(), answer));
    }

    @Test void incorrectAnswerRequiresANewQuestion() {
        var questions = new FarmerLoginQuestion();
        var q = questions.issue();
        assertFalse(questions.consume(q.id(), "0"));
        assertFalse(questions.consume(q.id(), Integer.toString(q.left() + q.right())));
    }

    @Test void oldQuestionDoesNotWork() {
        class TestClock extends Clock {
            Instant current = Instant.EPOCH;
            public ZoneId getZone() { return ZoneOffset.UTC; }
            public Clock withZone(ZoneId zone) { return this; }
            public Instant instant() { return current; }
        }
        var clock = new TestClock();
        var questions = new FarmerLoginQuestion(clock);
        var q = questions.issue();
        clock.current = clock.current.plusSeconds(181);
        assertFalse(questions.consume(q.id(), Integer.toString(q.left() + q.right())));
    }
}
