package ro.damaris.menubuilder.observer;

public interface Subject {

    void attach(Observer observer);

    void detach(Observer observer);

    void notifyObservers(Object eventPayload);
}
