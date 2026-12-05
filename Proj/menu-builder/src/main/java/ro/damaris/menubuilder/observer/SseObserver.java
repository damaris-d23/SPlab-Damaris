package ro.damaris.menubuilder.observer;

import org.springframework.http.MediaType;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

public class SseObserver implements Observer {

    private final SseEmitter emitter;
    private final Subject subject;

    public SseObserver(SseEmitter emitter, Subject subject) {
        this.emitter = emitter;
        this.subject = subject;
        this.emitter.onCompletion(() -> this.subject.detach(this));
        this.emitter.onTimeout(() -> {
            this.subject.detach(this);
            this.emitter.complete();
        });
        this.emitter.onError(ex -> this.subject.detach(this));
    }

    @Override
    public void update(Object eventPayload) {
        try {
            emitter.send(SseEmitter.event()
                    .name("menu-update")
                    .data(eventPayload, MediaType.APPLICATION_JSON));
        } catch (Exception e) {
            subject.detach(this);
            try {
                emitter.complete();
            } catch (Exception ignored) {
                // Conexiunea este deja închisă
            }
        }
    }
}
