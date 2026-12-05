package ro.damaris.menubuilder.models;

import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public abstract class BaseElement {

    protected Long id;

    public void add(BaseElement element) {
        throw new UnsupportedOperationException("Operația add nu este suportată pe acest element.");
    }

    public void remove(BaseElement element) {
        throw new UnsupportedOperationException("Operația remove nu este suportată pe acest element.");
    }

    public BaseElement get(int index) {
        throw new UnsupportedOperationException("Operația get nu este suportată pe acest element.");
    }

    public abstract void print(String indent);
}
