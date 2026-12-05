package ro.damaris.menubuilder.controllers;

import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;
import ro.damaris.menubuilder.observer.MenuSubject;
import ro.damaris.menubuilder.observer.SseObserver;

@RestController
public class MenuSseController {

    private final MenuSubject menuSubject;

    public MenuSseController(MenuSubject menuSubject) {
        this.menuSubject = menuSubject;
    }

    @GetMapping(value = "/api/menus-sse", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter streamMenuUpdates() {
        SseEmitter emitter = new SseEmitter(0L);
        SseObserver observer = new SseObserver(emitter, menuSubject);
        menuSubject.attach(observer);
        return emitter;
    }
}
